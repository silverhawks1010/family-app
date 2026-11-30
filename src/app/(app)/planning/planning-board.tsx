"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { FamilyEvent } from "@/lib/database.types";
import { addDays, formatLong, formatShort } from "@/lib/dates";

type Member = { userId: string; name: string };

type Props = {
  familyId: string;
  userId: string;
  isAdmin: boolean;
  members: Member[];
  days: string[];
  today: string;
  initialEvents: FamilyEvent[];
};

const COLORS = ["bg-orange-500", "bg-sky-500", "bg-emerald-500", "bg-violet-500", "bg-rose-500", "bg-amber-500", "bg-teal-500"];

const hhmm = (t: string | null) => (t ? t.slice(0, 5).replace(":", "h") : null);

function sortEvents(a: FamilyEvent, b: FamilyEvent) {
  return a.event_date.localeCompare(b.event_date) || (a.start_time ?? "").localeCompare(b.start_time ?? "");
}

export function PlanningBoard({ familyId, userId, isAdmin, members, days, today, initialEvents }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [events, setEvents] = useState(initialEvents);
  const [editing, setEditing] = useState<Partial<FamilyEvent> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const colorOf = useMemo(() => {
    const map = new Map(members.map((m, i) => [m.userId, COLORS[i % COLORS.length]]));
    return (id: string) => map.get(id) ?? "bg-stone-400";
  }, [members]);
  const nameOf = (id: string) => members.find((m) => m.userId === id)?.name ?? "?";

  useEffect(() => {
    const channel = supabase
      .channel(`events-${familyId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "family_events", filter: `family_id=eq.${familyId}` }, (payload) => {
        setEvents((prev) => {
          if (payload.eventType === "DELETE") return prev.filter((e) => e.id !== (payload.old as FamilyEvent).id);
          const e = payload.new as FamilyEvent;
          const rest = prev.filter((x) => x.id !== e.id);
          return e.event_date >= days[0] && e.event_date <= days[6] ? [...rest, e].sort(sortEvents) : rest;
        });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, familyId, days]);

  async function save(form: FormData) {
    setError(null);
    const payload = {
      title: String(form.get("title") ?? "").trim(),
      event_date: String(form.get("event_date")),
      start_time: String(form.get("start_time") ?? "") || null,
      end_time: String(form.get("end_time") ?? "") || null,
      location: String(form.get("location") ?? "").trim() || null,
      notes: String(form.get("notes") ?? "").trim() || null,
      participants: form.getAll("participants").map(String),
    };
    if (!payload.title) return setError("Donne un titre à l'événement.");

    const query = editing?.id
      ? supabase.from("family_events").update(payload).eq("id", editing.id).select().single()
      : supabase.from("family_events").insert({ ...payload, family_id: familyId, created_by: userId }).select().single();
    const { data, error } = await query;
    if (error || !data) return setError("Impossible d'enregistrer. Réessaie.");

    setEvents((prev) => {
      const rest = prev.filter((e) => e.id !== data.id);
      return data.event_date >= days[0] && data.event_date <= days[6] ? [...rest, data].sort(sortEvents) : rest;
    });
    setEditing(null);
  }

  async function remove(id: string) {
    const { error } = await supabase.from("family_events").delete().eq("id", id);
    if (error) return setError("Suppression impossible.");
    setEvents((prev) => prev.filter((e) => e.id !== id));
    setEditing(null);
  }

  const canEdit = (e: Partial<FamilyEvent>) => !e.id || e.created_by === userId || isAdmin;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href={`/planning?jour=${addDays(days[0], -7)}`} className="rounded-lg px-3 py-1 text-muted" aria-label="Semaine précédente">‹</Link>
        <span className="text-sm font-medium">Semaine du {formatShort(days[0])} au {formatShort(days[6])}</span>
        <Link href={`/planning?jour=${addDays(days[0], 7)}`} className="rounded-lg px-3 py-1 text-muted" aria-label="Semaine suivante">›</Link>
      </div>

      {days.map((d) => {
        const list = events.filter((e) => e.event_date === d);
        return (
          <section key={d} className={d < today ? "opacity-60" : ""}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className={`text-sm font-semibold capitalize ${d === today ? "text-brand" : ""}`}>
                {d === today ? `Aujourd'hui · ${formatLong(d)}` : formatLong(d)}
              </h2>
              <button onClick={() => setEditing({ event_date: d, participants: [] })} className="px-2 text-xl leading-none text-brand" aria-label="Ajouter">+</button>
            </div>
            {list.length === 0 ? (
              <p className="pb-2 text-xs text-muted">Rien de prévu</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {list.map((e) => (
                  <li key={e.id}>
                    <button onClick={() => setEditing(e)} className="card flex w-full items-start gap-3 text-left">
                      <span className="w-12 shrink-0 text-xs font-semibold text-muted">
                        {hhmm(e.start_time) ?? "Journée"}
                        {e.end_time && <span className="block font-normal">{hhmm(e.end_time)}</span>}
                      </span>
                      <span className="flex-1">
                        <span className="block font-medium">{e.title}</span>
                        {e.location && <span className="block text-xs text-muted">📍 {e.location}</span>}
                        {e.participants.length > 0 && (
                          <span className="mt-1 flex flex-wrap gap-1">
                            {e.participants.map((p) => (
                              <span key={p} className={`rounded-full px-2 py-0.5 text-[11px] text-white ${colorOf(p)}`}>{nameOf(p)}</span>
                            ))}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <button onClick={() => setEditing({ event_date: days.includes(today) ? today : days[0], participants: [] })} className="btn-primary fixed bottom-24 right-4 z-10 h-14 w-14 rounded-full p-0 text-2xl shadow-lg" aria-label="Nouvel événement">
        +
      </button>

      {editing && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40" onClick={() => setEditing(null)}>
          <form
            action={save}
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <h2 className="text-lg font-semibold">{editing.id ? "Modifier l'événement" : "Nouvel événement"}</h2>
            <fieldset disabled={!canEdit(editing)} className="flex flex-col gap-3">
              <input name="title" className="input" placeholder="Rendez-vous médecin, foot, anniversaire…" defaultValue={editing.title ?? ""} maxLength={120} autoFocus={!editing.id} />
              <input name="event_date" type="date" className="input" defaultValue={editing.event_date} required />
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-muted">Début<input name="start_time" type="time" className="input mt-1" defaultValue={editing.start_time?.slice(0, 5) ?? ""} /></label>
                <label className="text-xs text-muted">Fin<input name="end_time" type="time" className="input mt-1" defaultValue={editing.end_time?.slice(0, 5) ?? ""} /></label>
              </div>
              <input name="location" className="input" placeholder="Lieu (optionnel)" defaultValue={editing.location ?? ""} maxLength={120} />
              <div>
                <p className="mb-1 text-xs text-muted">Qui est concerné ?</p>
                <div className="flex flex-wrap gap-2">
                  {members.map((m) => (
                    <label key={m.userId} className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
                      <input type="checkbox" name="participants" value={m.userId} defaultChecked={editing.participants?.includes(m.userId)} className="sr-only" />
                      {m.name}
                    </label>
                  ))}
                </div>
              </div>
              <textarea name="notes" className="input min-h-20" placeholder="Notes (optionnel)" defaultValue={editing.notes ?? ""} maxLength={500} />
            </fieldset>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline flex-1">Fermer</button>
              {canEdit(editing) && <button className="btn-primary flex-1">Enregistrer</button>}
            </div>
            {editing.id && canEdit(editing) && (
              <button type="button" onClick={() => remove(editing.id!)} className="py-2 text-sm text-red-600 underline">Supprimer l&apos;événement</button>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
