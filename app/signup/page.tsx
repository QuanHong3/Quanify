import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "../unlock/AuthShell";
import { SignUpForm } from "../unlock/AuthForms";
import { showcaseName } from "@/lib/auth/showcase";
import styles from "../unlock/unlock.module.css";

export const metadata: Metadata = { title: "Create your space" };
export const dynamic = "force-dynamic";

export default async function SignUpPage() {
  const name = await showcaseName();
  return (
    <AuthShell title="Create your space" lead="A private map of what you learn about yourself. Only you can open it.">
      {name && (
        <Link href="/map" className={`btn btn-quiet ${styles.showcase}`}>
          See {name}&rsquo;s universe first
        </Link>
      )}
      <SignUpForm />
      <div className={styles.links}>
        <Link href="/unlock">Already have a space? Sign in</Link>
      </div>
    </AuthShell>
  );
}
