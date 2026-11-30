import { createClient } from "@/lib/supabase/server";
import { getFamilyContext } from "@/lib/family";
import { isISODate, mondayOf, todayISO, weekDays } from "@/lib/dates";
import { MealBoard, type Member } from "./meal-board";

export default async function RepasPage({ searchParams }: PageProps<"/repas">) {
  const ctx = await getFamilyContext();
  const supabase = await createClient();
  const { jour } = await searchParams;

  const today = todayISO();
  const selected = isISODate(jour) ? jour : today;
  const days = weekDays(mondayOf(selected));

  const [{ data: members }, { data: attendance }] = await Promise.all([
    supabase
      .from("family_members")
      .select("user_id, role, profiles(display_name, avatar_url)")
      .eq("family_id", ctx.family.id)
      .order("joined_at"),
    supabase
      .from("meal_attendance")
      .select("*")
      .eq("family_id", ctx.family.id)
      .gte("meal_date", days[0])
      .lte("meal_date", days[6]),
  ]);

  const memberList: Member[] = (members ?? []).map((m) => ({
    userId: m.user_id,
    role: m.role,
    name: m.profiles?.display_name || "Membre",
  }));

  return (
    <MealBoard
      key={`${ctx.family.id}-${days[0]}`}
      familyId={ctx.family.id}
      userId={ctx.userId}
      isAdmin={ctx.role === "admin"}
      members={memberList}
      days={days}
      today={today}
      initialDay={selected}
      initialAttendance={attendance ?? []}
    />
  );
}
