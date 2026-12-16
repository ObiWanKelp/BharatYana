"use client";
// Gentle smooth scrolling for mouse wheels (Lenis). Off for people who prefer
// reduced motion and on touch screens, and never inside maps, dialogs,
// menus or horizontal carousels, which handle their own scrolling.
import { useEffect } from "react";
import Lenis from "lenis";

const SKIP = ".maplibregl-map, dialog, [data-lenis-prevent], [role='dialog'], [role='menu'], textarea, select";

export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    if (window.matchMedia("(pointer: coarse)").matches) return undefined;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      anchors: true,
      prevent: (node) => Boolean(node?.closest?.(SKIP)),
    });
    let raf = requestAnimationFrame(function loop(t) {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
  return null;
}
