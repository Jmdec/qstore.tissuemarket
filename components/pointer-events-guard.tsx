"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Clears a stuck `pointer-events: none` left on <body> by Radix dialogs
// that closed mid-navigation (login/register redirects).
export function PointerEventsGuard() {
  const pathname = usePathname();

  useEffect(() => {
    const t = setTimeout(() => {
      const hasOpenModal = document.querySelector(
        '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
      );
      if (!hasOpenModal && document.body.style.pointerEvents === "none") {
        document.body.style.pointerEvents = "";
      }
    }, 400);
    return () => clearTimeout(t);
  }, [pathname]);

  return null;
}
