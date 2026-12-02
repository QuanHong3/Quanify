import "server-only";
import type { Repository } from "./repository";
import { FileRepository } from "./file-repository";
import { SupabaseRepository } from "./supabase-repository";

let instance: Repository | undefined;

/**
 * The one place that decides where data lives. Supabase when configured,
 * otherwise a local JSON file (development only).
 */
export function getRepository(): Repository {
  if (instance) return instance;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    instance = new SupabaseRepository(url, key);
  } else {
    if (process.env.VERCEL) {
      throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set when deployed.");
    }
    instance = new FileRepository();
  }
  return instance;
}

export type { Repository } from "./repository";
