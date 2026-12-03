import "server-only";
import type { Repository } from "./repository";
import { FileRepository } from "./file-repository";
import { SupabaseRepository } from "./supabase-repository";

// Kept on globalThis so every server bundle in development shares one store
// and one write queue; separate copies could save over each other.
const shared = globalThis as unknown as { __quanifyRepo?: Repository };

/**
 * The one place that decides where data lives. Supabase when configured,
 * otherwise a local JSON file (development only).
 */
export function getRepository(): Repository {
  if (shared.__quanifyRepo) return shared.__quanifyRepo;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    shared.__quanifyRepo = new SupabaseRepository(url, key);
  } else {
    if (process.env.VERCEL) {
      throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set when deployed.");
    }
    shared.__quanifyRepo = new FileRepository();
  }
  return shared.__quanifyRepo;
}

export type { Repository } from "./repository";
