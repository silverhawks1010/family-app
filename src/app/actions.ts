"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_FAMILY_COOKIE } from "@/lib/family";

export type ActionState = { error?: string; ok?: string } | undefined;

async function setActiveFamily(id: string) {
  (await cookies()).set(ACTIVE_FAMILY_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export async function createFamily(_: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Donne un nom à ta famille." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_family", { family_name: name });
  if (error) return { error: error.message };
  await setActiveFamily(data);
  redirect("/repas");
}

export async function joinFamily(_: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return { error: "Entre le code d'invitation." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_family", { invite_code: code });
  if (error) return { error: error.message.includes("invalide") ? "Code invalide ou expiré." : error.message };
  await setActiveFamily(data);
  redirect("/repas");
}

export async function switchFamily(formData: FormData) {
  await setActiveFamily(String(formData.get("familyId")));
  revalidatePath("/", "layout");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
