"use client";

import { useState } from "react";

export function CopyButton({ text, title }: { text: string; title?: string }) {
  const [done, setDone] = useState(false);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `${title ?? ""} : ${text}`.trim(), url: text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      // User cancelled the share sheet.
    }
  }

  return (
    <button type="button" onClick={share} className="rounded-lg bg-surface-2 px-2 py-1 text-xs">
      {done ? "Copié !" : "Partager"}
    </button>
  );
}
