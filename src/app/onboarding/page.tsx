import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForms } from "./forms";
import { signOut } from "@/app/actions";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { count } = await supabase
    .from("family_members")
    .select("family_id", { count: "exact", head: true })
    .eq("user_id", data.claims.sub);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-6 py-10">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Bienvenue 👋</h1>
        <p className="mt-1 text-sm text-muted">Crée ta famille, ou demande à un proche de t&apos;ajouter à la sienne.</p>
      </div>
      {(count ?? 0) > 0 && (
        <Link href="/repas" className="btn-primary">Aller à ma famille</Link>
      )}
      <OnboardingForms />
      <form action={signOut} className="text-center">
        <button className="text-sm text-muted underline">Se déconnecter</button>
      </form>
    </main>
  );
}
