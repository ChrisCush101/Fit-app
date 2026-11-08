"use client";

import { useCallback, useEffect, useRef } from "react";

/** For a sideways-scrolling tab bar: hides the edge fade once you've reached the end. */
export function useSegScroll() {
  const segRef = useRef<HTMLDivElement>(null);
  const segEdge = useCallback(() => {
    const el = segRef.current;
    if (el) el.classList.toggle("at-end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);
  useEffect(() => { segEdge(); window.addEventListener("resize", segEdge); return () => window.removeEventListener("resize", segEdge); }, [segEdge]);
  return { segRef, segEdge };
}
export const centerTab = (e: { currentTarget: HTMLElement }) => { try { e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); } catch { /* old browser */ } };
