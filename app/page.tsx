"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// A client-side redirect, so the same code works as a website and bundled inside the iPhone app.
export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace("/fitness"); }, [router]);
  return null;
}
