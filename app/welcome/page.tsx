import { redirect } from "next/navigation";

/** Naming the centre now happens on the map itself. */
export default function WelcomePage() {
  redirect("/map");
}
