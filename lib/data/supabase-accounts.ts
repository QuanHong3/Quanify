import type { SupabaseClient } from "@supabase/supabase-js";
import { UsernameTakenError, type Account, type AccountStore, type NewAccount } from "./repository";

type AccountRow = {
  id: string;
  username: string | null;
  email: string | null;
  is_showcase: boolean;
  created_at: string;
  password_hash?: string | null;
};
const COLS = "id, username, email, is_showcase, created_at";
const toAccount = (r: AccountRow): Account => ({
  id: r.id,
  username: r.username,
  email: r.email,
  isShowcase: r.is_showcase,
  createdAt: r.created_at,
});

function must<T>(result: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (result.error) {
    // Unique index on lower(username).
    if (result.error.code === "23505") throw new UsernameTakenError();
    throw new Error(result.error.message);
  }
  return result.data as T;
}

/** Accounts in Supabase. Server-only: uses the service-role key. */
export class SupabaseAccounts implements AccountStore {
  constructor(private readonly db: SupabaseClient) {}

  async getAccount(id: string): Promise<Account | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const row = must<AccountRow | null>(await this.db.from("accounts").select(COLS).eq("id", id).maybeSingle());
    return row ? toAccount(row) : null;
  }

  async findByUsername(username: string): Promise<(Account & { passwordHash: string }) | null> {
    const row = must<AccountRow | null>(
      await this.db.from("accounts").select(`${COLS}, password_hash`).ilike("username", escapeLike(username)).maybeSingle(),
    );
    return row && row.password_hash ? { ...toAccount(row), passwordHash: row.password_hash } : null;
  }

  async createAccount(input: NewAccount): Promise<Account> {
    const row = must<AccountRow>(
      await this.db
        .from("accounts")
        .insert({ username: input.username, password_hash: input.passwordHash, email: input.email })
        .select(COLS)
        .single(),
    );
    return toAccount(row);
  }

  async showcase(): Promise<Account | null> {
    const row = must<AccountRow | null>(await this.db.from("accounts").select(COLS).eq("is_showcase", true).maybeSingle());
    return row ? toAccount(row) : null;
  }

  async claimShowcase(input: NewAccount): Promise<Account | null> {
    const rows = must<AccountRow[]>(
      await this.db
        .from("accounts")
        .update({ username: input.username, password_hash: input.passwordHash, email: input.email })
        .eq("is_showcase", true)
        .is("username", null)
        .select(COLS),
    );
    return rows[0] ? toAccount(rows[0]) : null;
  }
}

/** Usernames only hold letters, numbers, dot, dash and underscore; make "_" match itself. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}
