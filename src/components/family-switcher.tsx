import { switchFamily } from "@/app/actions";

type Props = {
  current: { id: string; name: string };
  families: { id: string; name: string }[];
};

export function FamilySwitcher({ current, families }: Props) {
  if (families.length <= 1) {
    return <h1 className="text-lg font-bold">{current.name}</h1>;
  }
  return (
    <form action={switchFamily} className="flex items-center gap-2">
      <select
        name="familyId"
        defaultValue={current.id}
        className="bg-transparent text-lg font-bold outline-none"
      >
        {families.map((f) => (
          <option key={f.id} value={f.id}>{f.name}</option>
        ))}
      </select>
      <button className="rounded-lg bg-surface-2 px-2 py-1 text-xs">Changer</button>
    </form>
  );
}
