/** Runs `mapper` with at most `limit` calls in flight, in input order. */
export const mapWithConcurrency = async <T, R>(
  items: readonly T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> => {
  const results = Array.from({ length: items.length }) as R[];
  const cursor = { next: 0 };
  const workerCount = Math.min(Math.max(limit, 1), items.length);

  const worker = async (): Promise<void> => {
    const index = cursor.next;
    if (index >= items.length) {
      return;
    }
    cursor.next += 1;
    const item = items[index];
    if (item !== undefined) {
      results[index] = await mapper(item, index);
    }
    await worker();
  };

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
};
