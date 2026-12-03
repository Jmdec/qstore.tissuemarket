// File: components/privacy-controls.tsx
"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resetConsent } from "@/lib/consent";

export function PrivacyControls() {
  const [busy, setBusy] = React.useState(false);

  const deleteData = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/personalization/data", {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Your personalization data was deleted");
    } catch {
      toast.error("Couldn't delete your data", {
        description: "Please try again in a moment.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
      <Button variant="outline" onClick={resetConsent}>
        Change my cookie choice
      </Button>
      <Button variant="outline" onClick={deleteData} disabled={busy}>
        {busy ? "Deleting..." : "Delete my personalization data"}
      </Button>
    </div>
  );
}
