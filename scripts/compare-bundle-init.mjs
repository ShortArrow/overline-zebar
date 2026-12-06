// Compares how far each built widget's JavaScript initializes in a bare
// Node sandbox, between two checkouts that have both been built.
//
// Usage, after building both checkouts with CI=1:
//   node --experimental-vm-modules scripts/compare-bundle-init.mjs <baseline-root> <candidate-root>
//
// Each widgets/<name>/dist/assets/index-*.js is evaluated as an ES module in
// a vm context that has no DOM, no network and no Tauri bridge: only a
// `document.createElement` stub so vite's modulepreload polyfill returns
// early, and a `window.matchMedia` stub. Evaluation runs until the bundle
// first needs something the sandbox does not provide. The script prints,
// per widget and per checkout, the error that stopped it and the statement
// it came from, and exits 1 if any widget stops elsewhere in the two builds.
// It only reads files.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const [baselineRoot, candidateRoot] = process.argv.slice(2);
if (!baselineRoot || !candidateRoot) {
  console.error(
    'usage: node --experimental-vm-modules scripts/compare-bundle-init.mjs <baseline-root> <candidate-root>'
  );
  process.exit(2);
}

const widgets = [
  'main',
  'example-widget',
  'config-widget',
  'system-stats',
  'script-launcher',
];

function bundlePath(root, widget) {
  const assets = path.join(root, 'widgets', widget, 'dist', 'assets');
  const entries = fs
    .readdirSync(assets)
    .filter((f) => /^index-.*\.js$/.test(f));
  if (entries.length !== 1) {
    throw new Error(
      `expected one index-*.js in ${assets}, found ${entries.length}`
    );
  }
  return path.join(assets, entries[0]);
}

// Identifiers are renamed between builds, so the context is compared with
// every identifier of up to three characters replaced by `_`.
function normalize(snippet) {
  return snippet.replace(/(?<![\w$])[A-Za-z_$][\w$]{0,2}(?![\w$])/g, '_');
}

async function stopPoint(file) {
  const code = fs.readFileSync(file, 'utf8');
  const asyncErrors = [];
  const onRejection = (e) =>
    asyncErrors.push(`${e?.name}: ${String(e?.message).slice(0, 100)}`);
  process.on('unhandledRejection', onRejection);

  const matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  const silent = () => {};
  const context = vm.createContext({
    console: {
      log: silent,
      info: silent,
      debug: silent,
      warn: silent,
      error: silent,
    },
    setTimeout,
    clearTimeout,
    queueMicrotask,
    document: { createElement: () => ({ relList: { supports: () => true } }) },
    window: { matchMedia },
  });
  const module = new vm.SourceTextModule(code, {
    context,
    identifier: 'bundle',
    initializeImportMeta(meta) {
      meta.url = 'file:///bundle.js';
    },
    importModuleDynamically() {
      throw new Error('dynamic import is not provided');
    },
  });
  await module.link(() => {
    throw new Error('static import is not provided');
  });

  let result;
  try {
    await module.evaluate();
    result = { stopped: 'evaluated to the end', statement: '', before: '' };
  } catch (e) {
    const frame = (e.stack ?? '')
      .split('\n')
      .find((l) => l.includes('bundle:'));
    const at = frame?.match(/bundle:(\d+):(\d+)/);
    let statement = '';
    let before = '';
    if (at) {
      const line = code.split('\n')[Number(at[1]) - 1];
      const column = Number(at[2]);
      const start =
        Math.max(line.lastIndexOf(';', column), line.lastIndexOf('}', column)) +
        1;
      statement = line.slice(start, column + 40);
      before = line.slice(Math.max(0, column - 120), column + 40);
    }
    result = {
      stopped: `${e.name}: ${String(e.message).slice(0, 120)}`,
      statement,
      before,
    };
  }

  await new Promise((resolve) => setTimeout(resolve, 200));
  process.off('unhandledRejection', onRejection);
  return { ...result, asyncErrors: [...new Set(asyncErrors)].sort() };
}

let differing = 0;
for (const widget of widgets) {
  const baseline = await stopPoint(bundlePath(baselineRoot, widget));
  const candidate = await stopPoint(bundlePath(candidateRoot, widget));
  // The code before the statement may differ, for example where one build
  // wraps a CommonJS module in a function; the stop point is the same when
  // the same error comes from the same statement with the same async errors.
  const same =
    baseline.stopped === candidate.stopped &&
    normalize(baseline.statement) === normalize(candidate.statement) &&
    baseline.asyncErrors.join('|') === candidate.asyncErrors.join('|');
  if (!same) differing += 1;
  console.log(
    `== ${widget}: ${same ? 'same stop point' : 'DIFFERENT stop point'}`
  );
  for (const [label, r] of [
    ['baseline ', baseline],
    ['candidate', candidate],
  ]) {
    console.log(`  ${label} stopped:   ${r.stopped}`);
    console.log(`  ${label} statement: ${r.statement}`);
    console.log(`  ${label} before:    ...${r.before}`);
    console.log(`  ${label} async:   ${r.asyncErrors.join(' / ') || '-'}`);
  }
}
process.exitCode = differing === 0 ? 0 : 1;
