"use client";

import { useActionState } from "react";
import { createFamily } from "@/app/actions";

export function OnboardingForms() {
  const [state, action, pending] = useActionState(createFamily, undefined);

  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="card flex flex-col gap-3">
        <h2 className="font-semibold">Créer une nouvelle famille</h2>
        <input name="name" className="input" placeholder="Famille Dupont" maxLength={80} />
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button className="btn-primary" disabled={pending}>{pending ? "…" : "Créer (je serai admin)"}</button>
      </form>
      <div className="card text-sm text-muted">
        <p className="font-semibold text-foreground">Rejoindre une famille existante</p>
        <p className="mt-1">Donne l&apos;email de ton compte à un admin de la famille : il t&apos;ajoute depuis l&apos;onglet Famille, puis recharge cette page.</p>
      </div>
    </div>
  );
}
