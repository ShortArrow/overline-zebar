/**
 * Lets `node --test` load this package's sources as they are written.
 *
 * Node's own type stripping stops at three things the sources use: imports
 * without a file extension, imports that name only types without the `type`
 * keyword, and `enum`. The bundler accepts all three, so the tests go through
 * the TypeScript compiler the package already depends on instead.
 *
 * `zebar` talks to the desktop app and has nothing to answer it here, so the
 * sources get `zebar-stub.mjs` in its place. A test file that imports `zebar`
 * itself gets the real package: it is there to test that package.
 *
 * `@overline-zebar/ui` names its built files, which are not there until the
 * package is built, so whatever imports it gets its sources instead.
 *
 * `@/` is each widget's own name for its `src` folder, set in its
 * tsconfig.json.
 *
 * A workspace package's file may be named without its extension
 * (`@overline-zebar/config/src/utils/generateId`).
 *
 * Use: node --import ./test/support/register.mjs --test "test/*.test.ts"
 */
import { readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ZEBAR_STUB = new URL('./zebar-stub.mjs', import.meta.url).href;
const UI_SOURCES = new URL('../../../ui/src/index.ts', import.meta.url).href;
const SUFFIXES = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const TYPESCRIPT_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;

function isFile(url) {
  return statSync(fileURLToPath(url), { throwIfNoEntry: false })?.isFile();
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'zebar' && !TEST_FILE.test(context.parentURL ?? '')) {
      return { url: ZEBAR_STUB, shortCircuit: true };
    }
    if (specifier === '@overline-zebar/ui') {
      return { url: UI_SOURCES, shortCircuit: true };
    }
    const parent = context.parentURL ?? '';
    const ownSources = parent.lastIndexOf('/src/');
    const relative =
      specifier.startsWith('@/') && ownSources !== -1
        ? parent.slice(0, ownSources + '/src/'.length) + specifier.slice(2)
        : specifier;
    if (
      (relative.startsWith('.') || relative.startsWith('file:')) &&
      parent.startsWith('file:')
    ) {
      for (const suffix of SUFFIXES) {
        const candidate = new URL(relative + suffix, parent);
        if (isFile(candidate)) {
          return { url: candidate.href, shortCircuit: true };
        }
      }
    }
    if (specifier.startsWith('@overline-zebar/')) {
      for (const suffix of SUFFIXES) {
        try {
          return nextResolve(specifier + suffix, context);
        } catch {
          // Not under this spelling; the next one is tried.
        }
      }
    }
    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (
      !url.startsWith('file:') ||
      !TYPESCRIPT_FILE.test(url) ||
      url.includes('/node_modules/')
    ) {
      return nextLoad(url, context);
    }
    const { outputText } = ts.transpileModule(
      readFileSync(fileURLToPath(url), 'utf8'),
      {
        fileName: fileURLToPath(url),
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      }
    );
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});
