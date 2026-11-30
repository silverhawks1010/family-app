"use client";

import { useActionState } from "react";
import { createFamily, joinFamily } from "@/app/actions";

export function OnboardingForms({ initialCode }: { initialCode: string }) {
  const [createState, createAction, creating] = useActionState(createFamily, undefined);
  const [joinState, joinAction, joining] = useActionState(joinFamily, undefined);

  return (
    <div className="flex flex-col gap-6">
      <form action={joinAction} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Rejoindre une famille</h2>
        <input
          name="code"
          className="input font-mono uppercase tracking-widest"
          placeholder="CODE1234"
          defaultValue={initialCode}
          maxLength={8}
          autoCapitalize="characters"
        />
        {joinState?.error && <p className="text-sm text-red-600">{joinState.error}</p>}
        <button className="btn-primary" disabled={joining}>{joining ? "…" : "Rejoindre"}</button>
      </form>

      <form action={createAction} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Créer une nouvelle famille</h2>
        <input name="name" className="input" placeholder="Famille Dupont" maxLength={80} />
        {createState?.error && <p className="text-sm text-red-600">{createState.error}</p>}
        <button className="btn-outline" disabled={creating}>{creating ? "…" : "Créer (je serai admin)"}</button>
      </form>
    </div>
  );
}
