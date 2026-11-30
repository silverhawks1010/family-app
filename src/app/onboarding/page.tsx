import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForms } from "./forms";
import { signOut } from "@/app/actions";

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const { code } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-6 py-10">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Bienvenue 👋</h1>
        <p className="mt-1 text-sm text-muted">Crée ta famille ou rejoins celle d&apos;un proche avec son code.</p>
      </div>
      <OnboardingForms initialCode={typeof code === "string" ? code : ""} />
      <form action={signOut} className="text-center">
        <button className="text-sm text-muted underline">Se déconnecter</button>
      </form>
    </main>
  );
}
