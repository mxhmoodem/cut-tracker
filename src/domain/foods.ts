import { MEM, TEMPLATES } from './plan';
import { isSwapComp } from './types';
import type {
  CustomFood, FixedComp, FoodValue, Macro, Settings, SwapGroup, SwapGroupId, SwapMember,
  TemplateId,
} from './types';

/**
 * Your foods, over the plan's.
 *
 * The plan in `plan.ts` is a set of generic figures — "Greek yogurt, 0%, 200 g".
 * The tub in your fridge says something slightly different, and next month it is
 * a different brand again. Everything here lets settings restate a food's name,
 * serving and macros without touching the plan, and lets you add foods of your
 * own to a swap group.
 *
 * Two kinds of key, so an edit survives being renamed and covers every meal the
 * food appears in:
 *
 * - `m:<member id>` — a swap-group member, or one of your own foods.
 * - `f:<name>|<amount>` — a fixed component, addressed by what the *plan* calls
 *   it. The same eggs appear in templates A and B under different component ids;
 *   this keys them together.
 */

export const memberKey = (memberId: string) => `m:${memberId}`;

export const fixedKey = (name: string, amt: string) => `f:${name}|${amt}`;

/** Ids for foods you add. Prefixed so they can never collide with the plan's. */
export const newFoodId = (): string =>
  `x${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;

export const sameFood = (a: FoodValue, b: FoodValue): boolean =>
  a.name === b.name && a.per === b.per && a.m.every((v, i) => v === b.m[i]);

const asValue = (v: FoodValue): FoodValue => ({ name: v.name, per: v.per, m: [...v.m] as Macro });

const edits = (s: Settings) => s.foods ?? {};
const customs = (s: Settings) => s.customFoods ?? [];

/** The plan's own figures for a key, or null if the key is not the plan's. */
export function planFood(key: string): FoodValue | null {
  if (key.startsWith('m:')) {
    const id = key.slice(2);
    for (const group of Object.values(MEM)) {
      const mem = group.members.find((x) => x.id === id);
      if (mem) return { name: mem.name, per: mem.per, m: mem.m };
    }
    return null;
  }
  if (key.startsWith('f:')) {
    const cut = key.indexOf('|');
    const name = key.slice(2, cut);
    const amt = key.slice(cut + 1);
    for (const comp of fixedComps()) {
      if (comp.name === name && comp.amt === amt) return { name: comp.name, per: comp.amt, m: comp.m };
    }
  }
  return null;
}

export const customFood = (s: Settings, key: string): CustomFood | undefined =>
  key.startsWith('m:') ? customs(s).find((f) => f.id === key.slice(2)) : undefined;

/** What a food currently is: your own, or the plan's with your edit folded in. */
export function foodValue(s: Settings, key: string): FoodValue | null {
  const mine = customFood(s, key);
  if (mine) return asValue(mine);

  const base = planFood(key);
  if (!base) return null;

  const e = edits(s)[key];
  return e ? { name: e.name ?? base.name, per: e.per ?? base.per, m: e.m ?? base.m } : asValue(base);
}

export const isEdited = (s: Settings, key: string): boolean => edits(s)[key] != null;

/** The swap group a food belongs to, or null for a fixed item. */
export function foodGroup(s: Settings, key: string): SwapGroupId | null {
  const mine = customFood(s, key);
  if (mine) return mine.g;
  if (key.startsWith('m:')) {
    const id = key.slice(2);
    for (const [g, group] of Object.entries(MEM) as [SwapGroupId, SwapGroup][]) {
      if (group.members.some((x) => x.id === id)) return g;
    }
  }
  return null;
}

/* ---- resolution, for the plan ---- */

const withEdit = (s: Settings, m: SwapMember): SwapMember => {
  const e = edits(s)[memberKey(m.id)];
  return e ? { ...m, name: e.name ?? m.name, per: e.per ?? m.per, m: e.m ?? m.m } : m;
};

/**
 * Built once per settings object. Settings are replaced on every edit, so a
 * WeakMap keyed on them is always correct, and the Log screen resolves eighty-odd
 * days without rebuilding the groups each time.
 */
const groupCache = new WeakMap<Settings, Record<SwapGroupId, SwapGroup>>();

/** Every swap group: the plan's members with your edits applied, then your own. */
export function groupsOf(s: Settings): Record<SwapGroupId, SwapGroup> {
  const hit = groupCache.get(s);
  if (hit) return hit;

  const built = {} as Record<SwapGroupId, SwapGroup>;
  for (const [id, group] of Object.entries(MEM) as [SwapGroupId, SwapGroup][]) {
    const mine = customs(s)
      .filter((f) => f.g === id)
      .map((f): SwapMember => ({ id: f.id, name: f.name, per: f.per, m: f.m }));
    built[id] = { name: group.name, members: [...group.members.map((m) => withEdit(s, m)), ...mine] };
  }

  groupCache.set(s, built);
  return built;
}

export const groupOf = (s: Settings, g: SwapGroupId): SwapGroup => groupsOf(s)[g];

/** A fixed component with your edit applied. */
export function fixedOf(s: Settings, c: FixedComp): FixedComp {
  const e = edits(s)[fixedKey(c.name, c.amt)];
  return e ? { ...c, name: e.name ?? c.name, amt: e.per ?? c.amt, m: e.m ?? c.m } : c;
}

/* ---- writes ---- */

/**
 * Saves a food. Your own foods are stored whole; the plan's are stored as the
 * difference from it, and an edit that matches the plan again is dropped rather
 * than kept as a redundant override.
 */
export function saveFood(s: Settings, key: string, v: FoodValue): Partial<Settings> {
  if (customFood(s, key)) {
    const id = key.slice(2);
    return { customFoods: customs(s).map((f) => (f.id === id ? { ...f, ...asValue(v) } : f)) };
  }

  const base = planFood(key);
  if (base && sameFood(base, v)) return resetFood(s, key);

  const e = base
    ? {
      ...(v.name === base.name ? null : { name: v.name }),
      ...(v.per === base.per ? null : { per: v.per }),
      ...(v.m.every((x, i) => x === base.m[i]) ? null : { m: [...v.m] as Macro }),
    }
    : asValue(v);

  return { foods: { ...edits(s), [key]: e } };
}

/** Adds a food of your own to a swap group. */
export function addFood(s: Settings, g: SwapGroupId, v: FoodValue): Partial<Settings> {
  return { customFoods: [...customs(s), { id: newFoodId(), g, ...asValue(v) }] };
}

/** Drops an edit, putting the plan's own figures back. */
export function resetFood(s: Settings, key: string): Partial<Settings> {
  const next = { ...edits(s) };
  delete next[key];
  return { foods: next };
}

/** Removes one of your own foods. Days that used it fall back to the plan's default. */
export function removeFood(s: Settings, key: string): Partial<Settings> {
  return { customFoods: customs(s).filter((f) => f.id !== key.slice(2)) };
}

/* ---- listing, for Setup ---- */

export interface FoodRow {
  key: string;
  name: string;
  per: string;
  m: Macro;
  /** The plan's figures, when this food is the plan's. */
  base: FoodValue | null;
  edited: boolean;
  custom: boolean;
  /** Templates a fixed item appears in, e.g. `A · C`. */
  where?: string;
}

export interface FoodSection {
  id: string;
  name: string;
  /** Set on swap groups, which can take foods of your own. */
  g?: SwapGroupId;
  rows: FoodRow[];
}

/** Every fixed component in the plan, deduplicated, with the templates using it. */
function fixedComps(): Array<FixedComp & { where: TemplateId[] }> {
  const out = new Map<string, FixedComp & { where: TemplateId[] }>();
  for (const t of Object.values(TEMPLATES)) {
    for (const meal of t.meals) {
      for (const c of meal.comps) {
        if (isSwapComp(c)) continue;
        const key = fixedKey(c.name, c.amt);
        const seen = out.get(key);
        if (seen) {
          if (!seen.where.includes(t.id)) seen.where.push(t.id);
        } else {
          out.set(key, { ...c, where: [t.id] });
        }
      }
    }
  }
  return [...out.values()];
}

const rowOf = (s: Settings, key: string, base: FoodValue | null, where?: string): FoodRow => {
  const v = foodValue(s, key) ?? (base as FoodValue);
  return {
    key,
    name: v.name,
    per: v.per,
    m: v.m,
    base,
    edited: isEdited(s, key),
    custom: base === null,
    where,
  };
};

/** Everything editable, grouped the way Setup lists it. */
export function foodSections(s: Settings): FoodSection[] {
  const sections: FoodSection[] = (Object.keys(MEM) as SwapGroupId[]).map((g) => ({
    id: g,
    name: MEM[g].name,
    g,
    rows: groupOf(s, g).members.map((mem) => {
      const key = memberKey(mem.id);
      return rowOf(s, key, planFood(key));
    }),
  }));

  sections.push({
    id: 'fixed',
    name: 'Everything else',
    rows: fixedComps().map((c) => {
      const key = fixedKey(c.name, c.amt);
      return rowOf(s, key, { name: c.name, per: c.amt, m: c.m }, c.where.join(' · '));
    }),
  });

  return sections;
}

/** How many foods carry your own numbers — the count Setup shows on the card. */
export const editedCount = (s: Settings): number =>
  Object.keys(edits(s)).length + customs(s).length;
