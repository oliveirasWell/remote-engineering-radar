import type { Db, RootDb } from './client';

type TransactionCapableDb = Db & Pick<RootDb, '$transaction'>;

const canStartTransaction = (db: Db): db is TransactionCapableDb =>
  '$transaction' in db && typeof db.$transaction === 'function';

/** Joins the caller's transaction when `db` is already one. */
export const runInTransaction = <Result>(
  db: Db,
  operation: (tx: Db) => Promise<Result>,
): Promise<Result> =>
  canStartTransaction(db) ? db.$transaction(operation) : operation(db);
