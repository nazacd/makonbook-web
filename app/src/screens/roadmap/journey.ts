// The journey map's layout, bottom to top: the start (ground), then each
// country's places zig-zagging up, a border wall into the next country, and
// the goal at the very top. Everything is in px from the top of the canvas,
// for a canvas `width` wide. A place is a stop (a university, a unit of the
// course) or a test on the path between two stops (the Foundation course's
// month tests), which sits in the middle, or an extra stop (a revision stop a
// teacher added after a lesson, spec 42.5): smaller, also in the middle.

export const STOP_GAP = 190; // between two stops
export const TEST_GAP = 150; // a test's share of the path
export const EXTRA_GAP = 120; // an extra stop's
export const GROUND = 150; // the start, at the bottom
export const WALL = 170; // a border into the next country
export const GOAL = 230; // the goal, at the top

/** Each country's own night colour. */
export const REGION_COLORS = ['#132a4a', '#24205c', '#3b1838', '#0f3b3d', '#2e2a12', '#1f3420'];

/** What a country holds, in order: its stops, and any test after one of them. */
export type NodeKind = 'stop' | 'test' | 'extra';
export type MapNode<T> = { key: string; kind: NodeKind; item: T };
export type MapCountry<T> = { name: string; code: string | null; locked: boolean; nodes: MapNode<T>[] };

/** A place on the canvas: `index` counts the stops (a test or an extra stop has the index of the stop before it), `seq` every place. */
export type Place<T> = MapNode<T> & { index: number; seq: number; country: number; x: number; y: number };
export type Region = { country: number; name: string; code: string | null; top: number; bottom: number; locked: boolean };

/** Short letters for a university's medallion: its own short name if it has one, else initials. */
export function initials(name: string): string {
  const inBrackets = name.match(/\(([A-Z]{2,6})\)/);
  if (inBrackets) return inBrackets[1]!;
  const first = name.split(/[\s(]/)[0]!;
  if (/^[A-Z]{2,6}$/.test(first)) return first; // KAIST, ETH, EPFL
  const words = name
    .replace(/\(.*?\)/g, '')
    .split(/[\s,-]+/)
    .filter((w) => w && !/^(of|the|and|in|for|de|at)$/i.test(w));
  return words
    .map((w) => w[0]!.toUpperCase())
    .join('')
    .slice(0, 4);
}

const gap = (n: { kind: NodeKind }) => (n.kind === 'test' ? TEST_GAP : n.kind === 'extra' ? EXTRA_GAP : STOP_GAP);

export function layout<T>(countries: MapCountry<T>[], width: number) {
  // A stop's x zig-zags: centre, right, centre, left… narrower on a phone, so the labels fit. A test or an extra stop sits in the middle.
  const swing = width < 600 ? 0.2 : Math.min(0.24, (width / 2 - 140) / width);
  const xAt = (i: number) => width * (0.5 + swing * [0, 1, 0, -1][i % 4]!);

  // Heights: ground, then per country (its places, plus a wall below every country but the first), then the goal.
  const regionHeights = countries.map((c, ci) => c.nodes.reduce((a, n) => a + gap(n), 0) + (ci > 0 ? WALL : 40));
  const height = GROUND + regionHeights.reduce((a, b) => a + b, 0) + GOAL;

  const regions: Region[] = [];
  const places: Place<T>[] = [];
  let bottom = height - GROUND; // y of the current region's bottom edge
  let stop = -1;
  countries.forEach((c, ci) => {
    const top = bottom - regionHeights[ci]!;
    regions.push({ country: ci, name: c.name, code: c.code, top, bottom, locked: c.locked });
    let y = bottom - (ci > 0 ? WALL : 40);
    for (const n of c.nodes) {
      if (n.kind === 'stop') stop++;
      const index = Math.max(0, stop);
      places.push({ ...n, index, seq: places.length, country: ci, x: n.kind === 'stop' ? xAt(index) : width / 2, y: y - gap(n) / 2 });
      y -= gap(n);
    }
    bottom = top;
  });
  return { height, regions, places };
}

/** The path between two places: a gentle S. */
export function segment(a: { x: number; y: number }, b: { x: number; y: number }) {
  const my = (a.y + b.y) / 2;
  return `M ${a.x} ${a.y} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
}

/** Between two places: into the next country it goes through the border's gate, straight up the middle. */
export function pathBetween(a: { x: number; y: number; country: number }, b: { x: number; y: number; country: number }, regions: Region[], width: number) {
  if (a.country === b.country) return segment(a, b);
  const wallBottom = regions[b.country]!.bottom;
  const below = { x: width / 2, y: wallBottom + 18 };
  const above = { x: width / 2, y: wallBottom - WALL + 10 };
  return `${segment(a, below)} L ${above.x} ${above.y} ${segment(above, b).replace(/^M [^C]+/, '')}`;
}
