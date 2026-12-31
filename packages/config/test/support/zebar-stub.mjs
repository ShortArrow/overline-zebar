/**
 * Stands in for `zebar` under `node --test` (see `register.mjs`).
 *
 * `emittedEvents` lists the names of the events the code under test sent to
 * the widget's window, oldest first. A test empties it before it acts.
 *
 * `windowSize` is the size the widget's window reports. A test sets its
 * fields before it acts.
 *
 * `tauriWindow.listen` takes a listener and never calls it: the window here
 * never loses focus.
 *
 * `startedPresets` lists the widgets the code under test asked Zebar to
 * open, each as [widget, preset, further arguments], oldest first. A test
 * empties it before it acts.
 *
 * `createProviderGroup` answers with what `reports` holds under each
 * provider's name at that moment, and null for the others: a provider that
 * has not reported yet. No later report ever comes. A test that needs a
 * provider puts its output into `reports` before it imports the code under
 * test.
 */
export const emittedEvents = [];

export const windowSize = { width: 0, height: 0 };

export const reports = {};

export const startedPresets = [];

export async function startWidgetPreset(widget, preset, args) {
  startedPresets.push([widget, preset, args]);
}

export function currentWidget() {
  return {
    tauriWindow: {
      emit(eventName) {
        emittedEvents.push(eventName);
      },
      async outerSize() {
        return { ...windowSize };
      },
      async listen() {},
    },
  };
}

export function createProviderGroup(providers) {
  return {
    outputMap: Object.fromEntries(
      Object.keys(providers).map((name) => [name, reports[name] ?? null])
    ),
    onOutput() {},
  };
}
