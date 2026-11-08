"use client";

import FitnessView from "@/components/FitnessView";
import { firstName, greeting, useSession } from "@/lib/session";

export default function FitnessPage() {
  const name = firstName(useSession());
  return (
    <main className="mid">
      <h1>{greeting(name)}</h1>
      <p className="sub">Log your workouts, and see progress per lift, weekly volume, and lifts that have stalled.</p>
      <FitnessView />
    </main>
  );
}
