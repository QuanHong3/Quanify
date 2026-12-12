import type { Metadata } from "next";
import Link from "next/link";
import { getAccounts } from "@/lib/data";
import { showcaseName } from "@/lib/auth/showcase";
import { AuthShell } from "./AuthShell";
import { SignInForm } from "./AuthForms";
import styles from "./unlock.module.css";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const showcase = await getAccounts().showcase();
  const unclaimed = showcase !== null && !showcase.username;
  const name = await showcaseName();
  return (
    <AuthShell title="Sign in">
      <SignInForm next={next ?? "/"} />
      <div className={styles.links}>
        <Link href="/signup">New here? Create your own space</Link>
        {name && (
          <Link href="/map" className={styles.showcase}>
            Look around {name}&rsquo;s map
          </Link>
        )}
        {unclaimed && <Link href="/claim">Had the old single password? Claim your space</Link>}
      </div>
    </AuthShell>
  );
}
