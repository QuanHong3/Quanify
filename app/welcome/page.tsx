import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth/owner";
import { getAccounts, repositoryFor } from "@/lib/data";
import { AuthShell } from "../unlock/AuthShell";
import { NameCentreForm } from "../unlock/AuthForms";

export const metadata: Metadata = { title: "Welcome" };
export const dynamic = "force-dynamic";

/** The first screen after signing up: name the planet everything turns around. */
export default async function WelcomePage() {
  const me = await requireOwner().catch(() => null);
  if (!me) redirect("/unlock");
  const self = await repositoryFor(me).findSelfTheme();
  const account = await getAccounts().getAccount(me);
  return (
    <AuthShell
      title="Your centre"
      lead="At the centre of your map sits one planet: you. Everything you learn will orbit it. What should it be called?"
    >
      <NameCentreForm suggestion={self?.name ?? account?.username ?? ""} />
    </AuthShell>
  );
}
