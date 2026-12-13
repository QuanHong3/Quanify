import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { JourneyView } from "@/components/journeys/JourneyView";
import { JourneySettings } from "@/components/journeys/JourneySettings";
import { getRepository } from "@/lib/data/space";
import { isOwner } from "@/lib/auth/owner";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Journey" };
export const dynamic = "force-dynamic";

export default async function JourneyPage({ params }: { params: Promise<{ journeyId: string }> }) {
  const { journeyId } = await params;
  if (!(await isOwner())) redirect(`/unlock?next=/journeys/${journeyId}`);
  const repo = await getRepository();
  const journey = /^[0-9a-f-]{36}$/i.test(journeyId) ? await repo.getJourney(journeyId) : null;
  if (!journey) notFound();
  const [steps, notes] = await Promise.all([repo.listSteps(journey.id), repo.listJourneyNotes(journey.id)]);
  return (
    <>
      <TopBar current="journeys" />
      <main className={styles.main}>
        <p className={styles.back}>
          <Link href="/journeys">All journeys</Link>
        </p>
        <h1 className={styles.goal}>{journey.title}</h1>
        <JourneyView journey={journey} steps={steps} notes={notes} />
        <JourneySettings journey={journey} />
      </main>
    </>
  );
}
