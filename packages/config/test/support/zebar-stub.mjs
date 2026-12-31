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
 * `createProviderGroup` answers with providers that have not reported yet:
 * every output is null and no report ever comes.
 */
export const emittedEvents = [];

export const windowSize = { width: 0, height: 0 };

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
      Object.keys(providers).map((name) => [name, null])
    ),
    onOutput() {},
  };
}
