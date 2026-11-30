import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FamilyRole } from "@/lib/database.types";

export const ACTIVE_FAMILY_COOKIE = "family_id";

export type FamilyContext = {
  userId: string;
  family: { id: string; name: string };
  role: FamilyRole;
  families: { id: string; name: string; role: FamilyRole }[];
};

/** Loads the signed-in user and their active family. Redirects when either is missing. */
export const getFamilyContext = cache(async (): Promise<FamilyContext> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: memberships } = await supabase
    .from("family_members")
    .select("role, families(id, name)")
    .eq("user_id", userId)
    .order("joined_at");

  const families = (memberships ?? [])
    .filter((m) => m.families)
    .map((m) => ({ id: m.families!.id, name: m.families!.name, role: m.role }));

  if (families.length === 0) redirect("/onboarding");

  const wanted = (await cookies()).get(ACTIVE_FAMILY_COOKIE)?.value;
  const active = families.find((f) => f.id === wanted) ?? families[0];

  return { userId, family: { id: active.id, name: active.name }, role: active.role, families };
});
