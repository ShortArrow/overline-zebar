/**
 * Stands in for `zebar` under `node --test` (see `register.mjs`).
 *
 * `emittedEvents` lists the names of the events the code under test sent to
 * the widget's window, oldest first. A test empties it before it acts.
 */
export const emittedEvents = [];

export function currentWidget() {
  return {
    tauriWindow: {
      emit(eventName) {
        emittedEvents.push(eventName);
      },
    },
  };
}
