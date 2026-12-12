import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth/owner";
import { repositoryFor } from "@/lib/data";
import { AuthShell } from "../unlock/AuthShell";
import { NameCentreForm } from "../unlock/AuthForms";

export const metadata: Metadata = { title: "Welcome" };
export const dynamic = "force-dynamic";

/** The first screen after signing up: name the planet everything turns around. */
export default async function WelcomePage() {
  const me = await requireOwner().catch(() => null);
  if (!me) redirect("/unlock");
  const self = await repositoryFor(me).findSelfTheme();
  return (
    <AuthShell
      question
      centre
      lead="At the centre of your map sits one planet: you. Everything you learn will orbit it."
      title="What should it be called?"
    >
      <NameCentreForm suggestion={self?.name ?? ""} />
    </AuthShell>
  );
}
