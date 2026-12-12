import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { MiniSky } from "@/components/journeys/MiniSky";
import { NewJourneyForm } from "@/components/journeys/NewJourneyForm";
import { getRepository } from "@/lib/data/space";
import { isOwner } from "@/lib/auth/owner";
import styles from "./page.module.css";
import sky from "@/components/journeys/journeys.module.css";

export const metadata: Metadata = { title: "Journeys" };
export const dynamic = "force-dynamic";

/** Every goal, each as its own small constellation, and the question that starts a new one. */
export default async function JourneysPage() {
  if (!(await isOwner())) redirect("/unlock?next=/journeys");
  const repo = await getRepository();
  const [journeys, steps] = await Promise.all([repo.listJourneys(), repo.listSteps()]);
  return (
    <>
      <TopBar current="journeys" />
      <main className={styles.main}>
        <h1 className={styles.title}>Journeys</h1>
        <section className={styles.begin} aria-labelledby="new-journey">
          <NewJourneyForm first={journeys.length === 0} />
        </section>
        {journeys.length > 0 && (
          <ul className={sky.journeys}>
            {[...journeys].reverse().map((j) => (
              <li key={j.id}>
                <Link href={`/journeys/${j.id}`} className={sky.card}>
                  <MiniSky steps={steps.filter((s) => s.journeyId === j.id)} />
                  <p className={sky.cardTitle}>{j.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
