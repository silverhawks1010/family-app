"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_FAMILY_COOKIE, getFamilyContext } from "@/lib/family";
import type { FamilyRole } from "@/lib/database.types";

function done() {
  revalidatePath("/", "layout");
}

export type AddMemberState = { error?: string; ok?: string } | undefined;

export async function addMember(_: AddMemberState, formData: FormData): Promise<AddMemberState> {
  const ctx = await getFamilyContext();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Entre l'email du compte à ajouter." };
  const role = formData.get("role") === "admin" ? "admin" : "member";
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_family_member", { fid: ctx.family.id, member_email: email, member_role: role });
  if (error) {
    return {
      error: error.message.includes("Aucun compte")
        ? "Aucun compte avec cet email. La personne doit d'abord s'inscrire sur l'app."
        : error.message,
    };
  }
  done();
  return { ok: "Membre ajouté !" };
}

export async function setRole(formData: FormData) {
  const ctx = await getFamilyContext();
  const role = String(formData.get("role")) as FamilyRole;
  const supabase = await createClient();
  await supabase
    .from("family_members")
    .update({ role })
    .match({ family_id: ctx.family.id, user_id: String(formData.get("userId")) });
  done();
}

export async function removeMember(formData: FormData) {
  const ctx = await getFamilyContext();
  const supabase = await createClient();
  await supabase
    .from("family_members")
    .delete()
    .match({ family_id: ctx.family.id, user_id: String(formData.get("userId")) });
  done();
}

export async function leaveFamily() {
  const ctx = await getFamilyContext();
  const supabase = await createClient();
  const { error } = await supabase.from("family_members").delete().match({ family_id: ctx.family.id, user_id: ctx.userId });
  if (error) redirect("/famille?erreur=admin");
  (await cookies()).delete(ACTIVE_FAMILY_COOKIE);
  redirect("/");
}

export async function renameFamily(formData: FormData) {
  const ctx = await getFamilyContext();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const supabase = await createClient();
  await supabase.from("families").update({ name }).eq("id", ctx.family.id);
  done();
}

export async function updateMyName(formData: FormData) {
  const ctx = await getFamilyContext();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const supabase = await createClient();
  await supabase.from("profiles").update({ display_name: name }).eq("id", ctx.userId);
  done();
}
