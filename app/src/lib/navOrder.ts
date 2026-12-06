import { useState } from 'react';

// The sidebar's order as a person arranged it (dragged by the grip, after
// SatTashkent's), kept in this browser under mb.sidebar.order.<person>: the
// sections' paths in their order. A section the saved order doesn't know (a
// new one) takes its place after its neighbour in the default order.

const keyOf = (person: string) => `mb.sidebar.order.${person}`;

function read(person: string): string[] | null {
  try {
    const raw = localStorage.getItem(keyOf(person));
    const v: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null;
  } catch {
    return null;
  }
}

/** The items in the saved order, the ones it doesn't know where the default puts them. */
export function arrange<T extends { to: string }>(items: T[], saved: string[] | null): T[] {
  if (!saved) return items;
  const byPath = new Map(items.map((i) => [i.to, i]));
  const out = saved.map((to) => byPath.get(to)).filter((i): i is T => !!i);
  items.forEach((item, k) => {
    if (out.includes(item)) return;
    const before = items
      .slice(0, k)
      .reverse()
      .find((p) => out.includes(p));
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, item);
  });
  return out;
}

/** The person's order, and how to change it (null puts the default back). */
export function useNavOrder(person: string) {
  const [saved, setSaved] = useState<string[] | null>(() => read(person));
  const save = (order: string[] | null) => {
    setSaved(order);
    try {
      if (order) localStorage.setItem(keyOf(person), JSON.stringify(order));
      else localStorage.removeItem(keyOf(person));
    } catch {
      // Not kept past this visit: fine.
    }
  };
  return { saved, save };
}

/** The list with the item at `from` moved to `to`. */
export function moved<T>(list: T[], from: number, to: number): T[] {
  const out = list.slice();
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item!);
  return out;
}
