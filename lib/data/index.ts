import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AccountStore, Repository } from "./repository";
import { FileAccounts, FileRepository } from "./file-repository";
import { SupabaseAccounts } from "./supabase-accounts";
import { SupabaseRepository } from "./supabase-repository";

// Kept on globalThis so every server bundle in development shares one client.
const shared = globalThis as unknown as { __quanifyDb?: SupabaseClient | null };

/**
 * The one place that decides where data lives. Supabase when configured,
 * otherwise a local JSON file (development only).
 */
function supabase(): SupabaseClient | null {
  if (shared.__quanifyDb !== undefined) return shared.__quanifyDb;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    shared.__quanifyDb = createClient(url, key, { auth: { persistSession: false } });
  } else {
    if (process.env.VERCEL) {
      throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set when deployed.");
    }
    shared.__quanifyDb = null;
  }
  return shared.__quanifyDb;
}

/** One account's space: everything this repository reads or writes belongs to that account. */
export function repositoryFor(ownerId: string): Repository {
  const db = supabase();
  return db ? new SupabaseRepository(db, ownerId) : new FileRepository(undefined, ownerId);
}

export function getAccounts(): AccountStore {
  const db = supabase();
  return db ? new SupabaseAccounts(db) : new FileAccounts();
}

export type { Account, AccountStore, Repository } from "./repository";
