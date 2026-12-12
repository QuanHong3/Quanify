import type { SupabaseClient } from "@supabase/supabase-js";

/** The part of the Supabase client the repository uses. */
export type Db = Pick<SupabaseClient, "from">;

type Row = Record<string, unknown>;
const own = (rows: Row | Row[], owner: string) =>
  Array.isArray(rows) ? rows.map((r) => ({ ...r, owner_id: owner })) : { ...rows, owner_id: owner };

/**
 * A client that only ever sees and writes one account's rows: every read,
 * update and delete is filtered by owner_id, and every insert or upsert is
 * stamped with it. The repository code stays the same; isolation between
 * accounts is enforced here, in one place.
 */
export function scopedClient(db: SupabaseClient, owner: string): Db {
  return {
    from(table: string) {
      const q = db.from(table);
      return {
        select: (...args: Parameters<typeof q.select>) => q.select(...args).eq("owner_id", owner),
        insert: (rows: Row | Row[], options?: Parameters<typeof q.insert>[1]) => q.insert(own(rows, owner), options),
        upsert: (rows: Row | Row[], options?: Parameters<typeof q.upsert>[1]) => q.upsert(own(rows, owner), options),
        update: (patch: Row, options?: Parameters<typeof q.update>[1]) => q.update(patch, options).eq("owner_id", owner),
        delete: (options?: Parameters<typeof q.delete>[0]) => q.delete(options).eq("owner_id", owner),
      } as unknown as typeof q;
    },
  } as Db;
}
