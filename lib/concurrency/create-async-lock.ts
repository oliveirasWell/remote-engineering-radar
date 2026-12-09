/** One shared queue. The next call starts only after the previous settles. */
export const createAsyncLock = (): (<T>(
  run: () => Promise<T>,
) => Promise<T>) => {
  const state = { tail: Promise.resolve() };
  return <T>(run: () => Promise<T>): Promise<T> => {
    const gate = state.tail.then(run, run);
    state.tail = gate.then(
      () => {},
      () => {},
    );
    return gate;
  };
};
