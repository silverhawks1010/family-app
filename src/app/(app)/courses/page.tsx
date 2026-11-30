import { createClient } from "@/lib/supabase/server";
import { getFamilyContext } from "@/lib/family";
import { ShoppingList } from "./shopping-list";

export default async function CoursesPage() {
  const ctx = await getFamilyContext();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("shopping_items")
    .select("*")
    .eq("family_id", ctx.family.id)
    .order("created_at");

  return <ShoppingList key={ctx.family.id} familyId={ctx.family.id} initialItems={items ?? []} />;
}
