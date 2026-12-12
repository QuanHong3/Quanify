import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccounts } from "@/lib/data";
import { AuthShell } from "../unlock/AuthShell";
import { ClaimForm } from "../unlock/AuthForms";
import styles from "../unlock/unlock.module.css";

export const metadata: Metadata = { title: "Claim your space", robots: { index: false } };
export const dynamic = "force-dynamic";

/** One time only: the space from before accounts gets a username and password. */
export default async function ClaimPage() {
  const showcase = await getAccounts().showcase();
  if (!showcase || showcase.username) redirect("/unlock");
  return (
    <AuthShell
      title="Claim your space"
      lead="Quanify now has accounts. Prove this space is yours with the password you used until now."
    >
      <ClaimForm />
      <div className={styles.links}>
        <Link href="/unlock">Back to sign in</Link>
      </div>
    </AuthShell>
  );
}
