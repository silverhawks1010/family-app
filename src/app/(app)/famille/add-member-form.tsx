"use client";

import { useActionState } from "react";
import { addMember } from "./actions";

export function AddMemberForm() {
  const [state, action, pending] = useActionState(addMember, undefined);
  return (
    <section className="card flex flex-col gap-3">
      <h2 className="font-semibold">Ajouter un membre</h2>
      <p className="text-sm text-muted">La personne s&apos;inscrit d&apos;abord sur l&apos;app, puis tu l&apos;ajoutes avec l&apos;email de son compte.</p>
      <form action={action} className="flex flex-col gap-2">
        <input name="email" type="email" className="input" placeholder="email@exemple.fr" autoComplete="off" />
        <div className="grid grid-cols-2 gap-2">
          <button name="role" value="member" className="btn-primary" disabled={pending}>Ajouter</button>
          <button name="role" value="admin" className="btn-outline" disabled={pending}>Ajouter en admin</button>
        </div>
      </form>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
    </section>
  );
}
