import { createClient } from "@/lib/supabase/server";
import { getFamilyContext } from "@/lib/family";
import { isISODate, mondayOf, todayISO, weekDays } from "@/lib/dates";
import { PlanningBoard } from "./planning-board";

export default async function PlanningPage({ searchParams }: PageProps<"/planning">) {
  const ctx = await getFamilyContext();
  const supabase = await createClient();
  const { jour } = await searchParams;

  const today = todayISO();
  const selected = isISODate(jour) ? jour : today;
  const days = weekDays(mondayOf(selected));

  const [{ data: members }, { data: events }] = await Promise.all([
    supabase
      .from("family_members")
      .select("user_id, profiles(display_name)")
      .eq("family_id", ctx.family.id)
      .order("joined_at"),
    supabase
      .from("family_events")
      .select("*")
      .eq("family_id", ctx.family.id)
      .gte("event_date", days[0])
      .lte("event_date", days[6])
      .order("event_date")
      .order("start_time", { nullsFirst: true }),
  ]);

  return (
    <PlanningBoard
      key={`${ctx.family.id}-${days[0]}`}
      familyId={ctx.family.id}
      userId={ctx.userId}
      isAdmin={ctx.role === "admin"}
      members={(members ?? []).map((m) => ({ userId: m.user_id, name: m.profiles?.display_name || "Membre" }))}
      days={days}
      today={today}
      initialEvents={events ?? []}
    />
  );
}
