// Sets a new password for an account, from your own computer, when it's forgotten.
// Run:  npm run reset-password                (your own space, the one visitors see)
//       npm run reset-password -- someone     (the account with that username)
// It prints the username, then asks for a new password twice.
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local; only someone
// holding that secret key can do this, which is what keeps it safe.

import fs from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { createClient } from "@supabase/supabase-js";

const MIN_PASSWORD = 8;
const scrypt = promisify(scryptCb);

async function loadEnv() {
  try {
    const text = await fs.readFile(path.join(process.cwd(), ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // No .env.local: rely on the environment.
  }
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

/** Same format the site uses: "scrypt$<salt>$<hash>", both base64. */
async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

await loadEnv();
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be in .env.local.");
const db = createClient(url, key, { auth: { persistSession: false } });

const wanted = process.argv.slice(2).find((a) => a !== "--");
const query = db.from("accounts").select("id, username, email");
const { data, error } = wanted ? await query.ilike("username", wanted) : await query.eq("is_showcase", true);
if (error) fail(`Couldn't read accounts: ${error.message}`);
const account = data?.[0];
if (!account) fail(wanted ? `No account called "${wanted}".` : "No showcase account found.");
if (!account.username) fail("This space hasn't been claimed yet: open /claim on the site instead.");

console.log(`\nYour username is:  ${account.username}`);

// Read answers line by line, so it works typed by hand or piped in.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
const lines = rl[Symbol.asyncIterator]();
const ask = async (prompt) => {
  process.stdout.write(prompt);
  const { value, done } = await lines.next();
  return done ? "" : value;
};
const first = await ask(`\nNew password (at least ${MIN_PASSWORD} characters), or just press Enter to keep the old one: `);
if (!first) {
  rl.close();
  console.log("\nPassword not changed.\n");
  process.exit(0);
}
const again = await ask("Type it again: ");
rl.close();
if (first.length < MIN_PASSWORD) fail(`Use at least ${MIN_PASSWORD} characters. Nothing was changed.`);
if (first !== again) fail("The two passwords don't match. Nothing was changed.");

const { error: saveError } = await db
  .from("accounts")
  .update({ password_hash: await hashPassword(first) })
  .eq("id", account.id);
if (saveError) fail(`Couldn't save the new password: ${saveError.message}`);
console.log(`\nDone. Sign in as "${account.username}" with your new password.\n`);
