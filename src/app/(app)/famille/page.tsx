import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getFamilyContext } from "@/lib/family";
import { signOut } from "@/app/actions";
import { AddMemberForm } from "./add-member-form";
import { leaveFamily, removeMember, renameFamily, setRole, updateMyName } from "./actions";

export default async function FamillePage({ searchParams }: PageProps<"/famille">) {
  const ctx = await getFamilyContext();
  const isAdmin = ctx.role === "admin";
  const supabase = await createClient();
  const { erreur } = await searchParams;

  const { data: members } = await supabase
    .from("family_members")
    .select("user_id, role, profiles(display_name)")
    .eq("family_id", ctx.family.id)
    .order("joined_at");
  const me = members?.find((m) => m.user_id === ctx.userId);

  return (
    <div className="flex flex-col gap-4">
      {erreur === "admin" && (
        <p className="card text-sm text-red-600">Nomme un autre admin avant de quitter la famille.</p>
      )}

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">Mon profil</h2>
        <form action={updateMyName} className="flex gap-2">
          <input name="name" defaultValue={me?.profiles?.display_name ?? ""} className="input flex-1" placeholder="Prénom" />
          <button className="btn-outline px-4">OK</button>
        </form>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">Membres ({members?.length ?? 0})</h2>
        <ul className="flex flex-col divide-y divide-border">
          {members?.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span>
                {m.profiles?.display_name || "Membre"}
                {m.user_id === ctx.userId && <span className="text-muted"> (moi)</span>}
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs ${m.role === "admin" ? "bg-brand text-white" : "bg-surface-2"}`}>
                  {m.role === "admin" ? "Admin" : "Membre"}
                </span>
                {isAdmin && m.user_id !== ctx.userId && (
                  <>
                    <form action={setRole}>
                      <input type="hidden" name="userId" value={m.user_id} />
                      <input type="hidden" name="role" value={m.role === "admin" ? "member" : "admin"} />
                      <button className="text-xs text-brand underline">{m.role === "admin" ? "Retirer admin" : "Passer admin"}</button>
                    </form>
                    <form action={removeMember}>
                      <input type="hidden" name="userId" value={m.user_id} />
                      <button className="text-xs text-red-600 underline">Retirer</button>
                    </form>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {isAdmin && <AddMemberForm />}

      {isAdmin && (
        <section className="card flex flex-col gap-3">
          <h2 className="font-semibold">Nom de la famille</h2>
          <form action={renameFamily} className="flex gap-2">
            <input name="name" defaultValue={ctx.family.name} className="input flex-1" maxLength={80} />
            <button className="btn-outline px-4">OK</button>
          </form>
        </section>
      )}

      <section className="card flex flex-col gap-3">
        <Link href="/onboarding" className="btn-outline">Créer ou rejoindre une autre famille</Link>
        <form action={leaveFamily}>
          <button className="btn-outline w-full text-red-600">Quitter cette famille</button>
        </form>
        <form action={signOut}>
          <button className="w-full py-2 text-sm text-muted underline">Se déconnecter</button>
        </form>
      </section>
    </div>
  );
}
