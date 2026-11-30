"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ShoppingItem } from "@/lib/database.types";

export const CATEGORIES = [
  { name: "Fruits & légumes", icon: "🥕" },
  { name: "Frais", icon: "🧀" },
  { name: "Viande & poisson", icon: "🥩" },
  { name: "Boulangerie", icon: "🥖" },
  { name: "Épicerie", icon: "🥫" },
  { name: "Surgelés", icon: "🧊" },
  { name: "Boissons", icon: "🧃" },
  { name: "Maison & hygiène", icon: "🧼" },
  { name: "Autre", icon: "🛍️" },
];

export function ShoppingList({ familyId, initialItems }: { familyId: string; initialItems: ShoppingItem[] }) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState(initialItems);
  const [category, setCategory] = useState("Autre");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const channel = supabase
      .channel(`shopping-${familyId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shopping_items", filter: `family_id=eq.${familyId}` }, (payload) => {
        setItems((prev) => {
          if (payload.eventType === "DELETE") return prev.filter((i) => i.id !== (payload.old as ShoppingItem).id);
          const item = payload.new as ShoppingItem;
          const exists = prev.some((i) => i.id === item.id);
          return exists ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item];
        });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, familyId]);

  async function add(form: FormData) {
    setError(null);
    const raw = String(form.get("name") ?? "").trim();
    if (!raw) return;
    // "2 kg pommes" or "pommes x3" → quantity + name
    const m = raw.match(/^(\d+[\d.,]*\s*(?:kg|g|l|cl|ml|x)?)\s+(.+)$/i) ?? raw.match(/^(.+?)\s+(x\s*\d+)$/i);
    const [name, quantity] = m ? (/^\d/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]]) : [raw, null];

    const draft: ShoppingItem = {
      id: crypto.randomUUID(),
      family_id: familyId,
      name,
      quantity,
      category,
      checked: false,
      added_by: null,
      checked_at: null,
      created_at: new Date().toISOString(),
    };
    setItems((prev) => [...prev, draft]);
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
    const { error } = await supabase.from("shopping_items").insert({ id: draft.id, family_id: familyId, name, quantity, category });
    if (error) {
      setItems((prev) => prev.filter((i) => i.id !== draft.id));
      setError("Ajout impossible. Réessaie.");
    }
  }

  async function toggle(item: ShoppingItem) {
    const checked = !item.checked;
    const checked_at = checked ? new Date().toISOString() : null;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked, checked_at } : i)));
    const { error } = await supabase.from("shopping_items").update({ checked, checked_at }).eq("id", item.id);
    if (error) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
      setError("Modification impossible.");
    }
  }

  async function remove(id: string) {
    const before = items;
    setItems((prev) => prev.filter((i) => i.id !== id));
    const { error } = await supabase.from("shopping_items").delete().eq("id", id);
    if (error) setItems(before);
  }

  async function clearChecked() {
    const ids = items.filter((i) => i.checked).map((i) => i.id);
    if (ids.length === 0) return;
    const before = items;
    setItems((prev) => prev.filter((i) => !i.checked));
    const { error } = await supabase.from("shopping_items").delete().in("id", ids);
    if (error) setItems(before);
  }

  const todo = items.filter((i) => !i.checked);
  const done = items.filter((i) => i.checked).sort((a, b) => (b.checked_at ?? "").localeCompare(a.checked_at ?? ""));
  const groups = CATEGORIES.map((c) => ({ ...c, items: todo.filter((i) => i.category === c.name) })).filter((g) => g.items.length > 0);
  const orphans = todo.filter((i) => !CATEGORIES.some((c) => c.name === i.category));
  if (orphans.length) groups.push({ name: "Autre", icon: "🛍️", items: orphans });

  return (
    <div className="flex flex-col gap-4">
      <form action={add} className="card flex flex-col gap-2">
        <div className="flex gap-2">
          <input ref={inputRef} name="name" className="input flex-1" placeholder="Ajouter (ex : 2 kg pommes)" autoComplete="off" enterKeyHint="done" maxLength={120} />
          <button className="btn-primary px-5" aria-label="Ajouter">+</button>
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => setCategory(c.name)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs ${category === c.name ? "bg-brand text-white" : "bg-surface-2"}`}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
      </form>

      {error && <p className="text-center text-sm text-red-600">{error}</p>}

      {todo.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">La liste est vide 🎉</p>
      ) : (
        groups.map((g) => (
          <section key={g.name}>
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.icon} {g.name}</h2>
            <ul className="card flex flex-col divide-y divide-border p-0">
              {g.items.map((i) => (
                <Row key={i.id} item={i} onToggle={toggle} onRemove={remove} />
              ))}
            </ul>
          </section>
        ))
      )}

      {done.length > 0 && (
        <section>
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Dans le panier ({done.length})</h2>
            <button onClick={clearChecked} className="text-xs text-brand underline">Vider</button>
          </div>
          <ul className="card flex flex-col divide-y divide-border p-0 opacity-70">
            {done.map((i) => (
              <Row key={i.id} item={i} onToggle={toggle} onRemove={remove} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Row({ item, onToggle, onRemove }: { item: ShoppingItem; onToggle: (i: ShoppingItem) => void; onRemove: (id: string) => void }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <button
        onClick={() => onToggle(item)}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${item.checked ? "border-green-600 bg-green-600 text-white" : "border-border"}`}
        aria-label={item.checked ? "Décocher" : "Cocher"}
      >
        {item.checked && "✓"}
      </button>
      <button onClick={() => onToggle(item)} className={`flex-1 text-left ${item.checked ? "line-through" : ""}`}>
        {item.name}
        {item.quantity && <span className="ml-2 text-sm text-muted">{item.quantity}</span>}
      </button>
      <button onClick={() => onRemove(item.id)} className="px-1 text-muted" aria-label="Supprimer">✕</button>
    </li>
  );
}
