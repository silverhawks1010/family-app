"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { AttendanceStatus, FamilyRole, MealAttendance, MealSlot } from "@/lib/database.types";
import { addDays, formatDayNumber, formatLong, formatShort, formatWeekday } from "@/lib/dates";

export type Member = { userId: string; role: FamilyRole; name: string };

type Props = {
  familyId: string;
  userId: string;
  isAdmin: boolean;
  members: Member[];
  days: string[];
  today: string;
  initialDay: string;
  initialAttendance: MealAttendance[];
};

const MEALS: { slot: MealSlot; label: string; icon: string }[] = [
  { slot: "lunch", label: "Midi", icon: "☀️" },
  { slot: "dinner", label: "Soir", icon: "🌙" },
];

const STATUS: Record<AttendanceStatus, { label: string; short: string; className: string }> = {
  present: { label: "Présent", short: "✓", className: "bg-green-600 text-white" },
  maybe: { label: "Peut-être", short: "?", className: "bg-amber-500 text-white" },
  absent: { label: "Absent", short: "✕", className: "bg-red-600 text-white" },
};
const ORDER: AttendanceStatus[] = ["present", "maybe", "absent"];

const key = (userId: string, date: string, meal: MealSlot) => `${userId}|${date}|${meal}`;

export function MealBoard(props: Props) {
  const { familyId, userId, isAdmin, members, days, today } = props;
  const supabase = useMemo(() => createClient(), []);
  const [day, setDay] = useState(props.initialDay);
  const [rows, setRows] = useState(() => new Map(props.initialAttendance.map((r) => [key(r.user_id, r.meal_date, r.meal), r])));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Live updates from other family members.
  useEffect(() => {
    const channel = supabase
      .channel(`meals-${familyId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meal_attendance", filter: `family_id=eq.${familyId}` },
        (payload) => {
          setRows((prev) => {
            const next = new Map(prev);
            if (payload.eventType === "DELETE") {
              const old = payload.old as Partial<MealAttendance>;
              for (const [k, v] of next) if (v.id === old.id) next.delete(k);
            } else {
              const r = payload.new as MealAttendance;
              if (r.meal_date >= days[0] && r.meal_date <= days[6]) next.set(key(r.user_id, r.meal_date, r.meal), r);
            }
            return next;
          });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, familyId, days]);

  function optimistic(k: string, value: MealAttendance | null) {
    setRows((prev) => {
      const next = new Map(prev);
      if (value) next.set(k, value);
      else next.delete(k);
      return next;
    });
  }

  async function save(target: string, date: string, meal: MealSlot, status: AttendanceStatus | null, guests?: number) {
    setError(null);
    const k = key(target, date, meal);
    const previous = rows.get(k) ?? null;

    if (status === null) {
      optimistic(k, null);
      const { error } = await supabase
        .from("meal_attendance")
        .delete()
        .match({ family_id: familyId, user_id: target, meal_date: date, meal });
      if (error) {
        optimistic(k, previous);
        setError("Impossible d'enregistrer. Réessaie.");
      }
      return;
    }

    const draft: MealAttendance = {
      id: previous?.id ?? crypto.randomUUID(),
      family_id: familyId,
      user_id: target,
      meal_date: date,
      meal,
      status,
      guests: guests ?? previous?.guests ?? 0,
      note: previous?.note ?? null,
      updated_at: new Date().toISOString(),
    };
    optimistic(k, draft);
    const { data, error } = await supabase
      .from("meal_attendance")
      .upsert(
        { family_id: familyId, user_id: target, meal_date: date, meal, status, guests: draft.guests, updated_at: draft.updated_at },
        { onConflict: "family_id,user_id,meal_date,meal" },
      )
      .select()
      .single();
    if (error) {
      optimistic(k, previous);
      setError("Impossible d'enregistrer. Réessaie.");
    } else if (data) optimistic(k, data);
  }

  function setMine(meal: MealSlot, status: AttendanceStatus) {
    const current = rows.get(key(userId, day, meal))?.status;
    startTransition(() => save(userId, day, meal, current === status ? null : status));
  }

  function cycleFor(target: string, meal: MealSlot) {
    const current = rows.get(key(target, day, meal))?.status;
    const idx = current ? ORDER.indexOf(current) : -1;
    const next = idx === ORDER.length - 1 ? null : ORDER[idx + 1];
    startTransition(() => save(target, day, meal, next));
  }

  function changeGuests(meal: MealSlot, delta: number) {
    const current = rows.get(key(userId, day, meal));
    const guests = Math.max(0, Math.min(30, (current?.guests ?? 0) + delta));
    startTransition(() => save(userId, day, meal, current?.status ?? "present", guests));
  }

  function wholeWeek(status: AttendanceStatus) {
    startTransition(async () => {
      for (const d of days.filter((d) => d >= today)) {
        for (const { slot } of MEALS) {
          if (!rows.get(key(userId, d, slot))) await save(userId, d, slot, status);
        }
      }
    });
  }

  function count(date: string, meal: MealSlot) {
    let people = 0;
    let maybe = 0;
    let unknown = 0;
    for (const m of members) {
      const r = rows.get(key(m.userId, date, meal));
      if (!r) unknown++;
      else if (r.status === "present") people += 1 + r.guests;
      else if (r.status === "maybe") maybe++;
    }
    return { people, maybe, unknown };
  }

  const prevWeek = addDays(days[0], -7);
  const nextWeek = addDays(days[0], 7);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href={`/repas?jour=${prevWeek}`} className="rounded-lg px-3 py-1 text-muted" aria-label="Semaine précédente">‹</Link>
        <span className="text-sm font-medium">
          Semaine du {formatShort(days[0])} au {formatShort(days[6])}
        </span>
        <Link href={`/repas?jour=${nextWeek}`} className="rounded-lg px-3 py-1 text-muted" aria-label="Semaine suivante">›</Link>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const lunch = count(d, "lunch").people;
          const dinner = count(d, "dinner").people;
          const selected = d === day;
          return (
            <button
              key={d}
              onClick={() => setDay(d)}
              className={`flex flex-col items-center rounded-xl py-2 text-xs ${
                selected ? "bg-brand text-white" : d === today ? "bg-surface-2 font-semibold" : "bg-surface"
              } ${d < today && !selected ? "opacity-50" : ""}`}
            >
              <span className="capitalize">{formatWeekday(d)}</span>
              <span className="text-base font-bold">{formatDayNumber(d)}</span>
              <span className={selected ? "text-white/80" : "text-muted"}>{lunch}·{dinner}</span>
            </button>
          );
        })}
      </div>

      <h2 className="text-lg font-semibold capitalize">
        {day === today ? "Aujourd'hui" : formatLong(day)}
      </h2>

      {MEALS.map(({ slot, label, icon }) => {
        const mine = rows.get(key(userId, day, slot));
        const { people, maybe, unknown } = count(day, slot);
        return (
          <section key={slot} className="card flex flex-col gap-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold">{icon} {label}</h3>
              <span className="text-sm">
                <strong className="text-lg">{people}</strong> {people > 1 ? "couverts" : "couvert"}
                {maybe > 0 && <span className="text-muted"> · {maybe} ?</span>}
                {unknown > 0 && <span className="text-muted"> · {unknown} sans réponse</span>}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {ORDER.map((s) => (
                <button
                  key={s}
                  onClick={() => setMine(slot, s)}
                  className={`rounded-xl py-3 text-sm font-medium transition ${
                    mine?.status === s ? STATUS[s].className : "bg-surface-2"
                  }`}
                >
                  {STATUS[s].label}
                </button>
              ))}
            </div>

            {mine?.status === "present" && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted">Invités avec moi</span>
                <div className="flex items-center gap-3">
                  <button onClick={() => changeGuests(slot, -1)} className="h-8 w-8 rounded-full bg-surface-2">−</button>
                  <span className="w-4 text-center font-semibold">{mine.guests}</span>
                  <button onClick={() => changeGuests(slot, 1)} className="h-8 w-8 rounded-full bg-surface-2">+</button>
                </div>
              </div>
            )}

            <ul className="flex flex-col divide-y divide-border">
              {members.map((m) => {
                const r = rows.get(key(m.userId, day, slot));
                const canEdit = isAdmin && m.userId !== userId;
                const pill = (
                  <span className={`rounded-full px-2.5 py-0.5 text-xs ${r ? STATUS[r.status].className : "bg-surface-2 text-muted"}`}>
                    {r ? STATUS[r.status].label : "—"}
                    {r?.status === "present" && r.guests > 0 ? ` +${r.guests}` : ""}
                  </span>
                );
                return (
                  <li key={m.userId} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {m.name}
                      {m.userId === userId && <span className="text-muted"> (moi)</span>}
                    </span>
                    {canEdit ? (
                      <button onClick={() => cycleFor(m.userId, slot)} aria-label={`Changer la présence de ${m.name}`}>
                        {pill}
                      </button>
                    ) : (
                      pill
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {error && <p className="text-center text-sm text-red-600">{error}</p>}

      <div className="card flex flex-col gap-2">
        <p className="text-sm text-muted">Remplir mes repas sans réponse cette semaine :</p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => wholeWeek("present")} className="btn-outline">Tous présent</button>
          <button onClick={() => wholeWeek("absent")} className="btn-outline">Tous absent</button>
        </div>
        {isAdmin && <p className="text-xs text-muted">Admin : touche le statut d&apos;un membre pour le changer.</p>}
      </div>
    </div>
  );
}
