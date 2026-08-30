import type { SwapGroup, SwapGroupId, Template, TemplateId } from './types';

/**
 * Today as a local calendar date.
 *
 * Date *keys* are local calendar days, while the arithmetic in `dates.ts` runs in
 * UTC — that combination gives stable day boundaries at the user's midnight
 * without DST ever shifting a stored key.
 */
export function today(): string {
  const d = new Date();
  const p = (v: number) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Length of a cut, in days. 12 weeks. */
export const PLAN_DAYS = 84;

/** Days per checkpoint block. */
export const BLOCK_DAYS = 14;

export const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const MON = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/** Interchangeable foods, grouped by the role they play in a meal. */
export const MEM: Record<SwapGroupId, SwapGroup> = {
  carb: {
    name: 'Carb swap',
    members: [
      { id: 'rice', name: 'Cooked rice', per: '100 g', m: [130, 3, 0, 28] },
      { id: 'wrap', name: 'Tortilla wrap', per: '1 wrap', m: [110, 4, 2, 19] },
      { id: 'potato', name: 'Boiled potato', per: '150 g', m: [117, 2, 0, 26] },
      { id: 'sweet', name: 'Sweet potato', per: '125 g', m: [108, 2, 0, 25] },
      { id: 'weetabix', name: 'Weetabix Protein', per: '2 biscuits', m: [145, 7, 2, 23], cap: 2 },
    ],
  },
  lean: {
    name: 'Lean protein swap',
    members: [
      { id: 'chicken', name: 'Chicken breast', per: '150 g', m: [248, 46, 5, 0] },
      { id: 'prawns', name: 'Prawns', per: '150 g', m: [149, 36, 1, 0] },
      // John West chunks in brine: 106 kcal, 25 g protein per 100 g drained.
      // Priced at two 145 g tins, which drain to roughly 190 g.
      { id: 'tuna', name: 'John West tuna, brine', per: '190 g drained', m: [201, 47, 1, 0] },
      { id: 'mince', name: 'Beef mince, 5%', per: '125 g', m: [171, 26, 6, 0] },
      { id: 'diced', name: 'Diced lean beef', per: '150 g', m: [180, 30, 5, 0] },
    ],
  },
  dairy: {
    name: 'Dairy protein swap',
    members: [
      { id: 'greek', name: 'Greek yogurt, 0%', per: '200 g', m: [114, 20, 1, 7] },
      { id: 'cottage', name: 'Cottage cheese, low-fat', per: '250 g', m: [188, 30, 5, 9] },
      { id: 'greekwhey', name: 'Yogurt + 15 g whey', per: '215 g', m: [173, 32, 1, 8] },
    ],
  },
  /**
   * Figures are the day's *pair* of lattes, which is what Setup's default picker
   * and any saved edit mean by them. Each latte meal takes `LATTE_U` of one.
   */
  latte: {
    name: 'Latte milk',
    members: [
      { id: 'whole', name: 'Whole milk', per: '2 × 182 kcal', m: [364, 19, 20, 28] },
      { id: 'semi', name: 'Semi-skimmed', per: '2 × 140 kcal', m: [280, 20, 10, 28] },
      { id: 'skim', name: 'Skimmed', per: '2 × 98 kcal', m: [196, 20, 1, 28] },
      { id: 'black', name: 'Americano, no milk', per: '2 × 5 kcal', m: [10, 1, 0, 2] },
    ],
  },
};

/** One latte's share of the pair the `latte` group is priced at. */
const LATTE_U = 0.5;

/** First latte meal -> second, per template. */
const LATTE_SPLIT: Record<string, string> = { a2: 'a2b', b2: 'b2b', c2: 'c2b' };

/**
 * The two lattes were one meal until they were split. A day ticked before that
 * carries the first id alone, and would now read as half a latte drunk — so
 * anything that ticked the old meal counts as having ticked both. Idempotent,
 * and applied wherever a stored day is read: local storage and the server.
 */
export function withSplitLattes(done: string[]): string[] {
  const add = Object.entries(LATTE_SPLIT)
    .filter(([first, second]) => done.includes(first) && !done.includes(second))
    .map(([, second]) => second);
  return add.length ? [...done, ...add] : done;
}

/** The three day templates the rotation draws from. */
export const TEMPLATES: Record<TemplateId, Template> = {
  A: {
    id: 'A',
    kind: 'Training',
    sub: 'Higher carb',
    meals: [
      {
        id: 'a1', slot: 'Breakfast', comps: [
          { id: 'a1e', name: 'Whole eggs', amt: '3', m: [216, 19, 15, 1] },
          { id: 'a1w', name: 'Egg whites', amt: '100 g', m: [52, 11, 0, 1] },
          { id: 'a1s', name: 'Smoked salmon', amt: '70 g', m: [127, 17, 6, 0] },
          { id: 'a1v', name: 'Spinach & tomatoes', amt: 'plate', m: [20, 2, 0, 3] },
        ],
      },
      { id: 'a2', slot: 'Latte 1', comps: [{ id: 'a2l', g: 'latte', mem: 'semi', u: LATTE_U }] },
      { id: 'a2b', slot: 'Latte 2', comps: [{ id: 'a2bl', g: 'latte', mem: 'semi', u: LATTE_U }] },
      {
        id: 'a3', slot: 'Pre-lift', comps: [
          { id: 'a3p', g: 'lean', mem: 'chicken' },
          { id: 'a3c', g: 'carb', mem: 'rice', u: 1.5 },
          { id: 'a3a', name: 'Avocado', amt: '80 g', m: [128, 2, 12, 7] },
          { id: 'a3s', name: 'Large salad', amt: 'bowl', m: [20, 2, 0, 4] },
        ],
      },
      {
        id: 'a4', slot: 'Post-lift', comps: [
          { id: 'a4p', g: 'lean', mem: 'mince' },
          { id: 'a4c', g: 'carb', mem: 'sweet', u: 1.6 },
          { id: 'a4v', name: 'Broccoli', amt: '200 g', m: [68, 6, 1, 14] },
        ],
      },
      {
        id: 'a5', slot: 'Evening', comps: [
          { id: 'a5d', g: 'dairy', mem: 'greek' },
          { id: 'a5b', name: 'Berries', amt: '100 g', m: [45, 1, 0, 10] },
        ],
      },
    ],
  },
  B: {
    id: 'B',
    kind: 'Rest',
    sub: 'Lower carb, higher fat',
    meals: [
      {
        id: 'b1', slot: 'Breakfast', comps: [
          { id: 'b1e', name: 'Whole eggs', amt: '3', m: [216, 19, 15, 1] },
          { id: 'b1w', name: 'Egg whites', amt: '100 g', m: [52, 11, 0, 1] },
          { id: 'b1c', g: 'carb', mem: 'wrap' },
          { id: 'b1v', name: 'Peppers & spinach', amt: 'plate', m: [20, 1, 0, 4] },
        ],
      },
      { id: 'b2', slot: 'Latte 1', comps: [{ id: 'b2l', g: 'latte', mem: 'semi', u: LATTE_U }] },
      { id: 'b2b', slot: 'Latte 2', comps: [{ id: 'b2bl', g: 'latte', mem: 'semi', u: LATTE_U }] },
      {
        id: 'b3', slot: 'Lunch', comps: [
          { id: 'b3p', g: 'lean', mem: 'prawns', u: 1.33 },
          { id: 'b3s', name: 'Big salad', amt: 'bowl', m: [30, 2, 0, 6] },
          { id: 'b3a', name: 'Avocado', amt: '80 g', m: [128, 2, 12, 7] },
          { id: 'b3o', name: 'Olive oil & lemon', amt: '10 g', m: [88, 0, 10, 0] },
        ],
      },
      {
        id: 'b4', slot: 'Dinner', comps: [
          { id: 'b4p', g: 'lean', mem: 'chicken' },
          { id: 'b4c', g: 'carb', mem: 'potato', u: 1.33 },
          { id: 'b4v', name: 'Green veg', amt: '200 g', m: [60, 5, 1, 10] },
        ],
      },
      {
        id: 'b5', slot: 'Evening', comps: [
          { id: 'b5d', g: 'dairy', mem: 'cottage' },
          { id: 'b5b', name: 'Berries', amt: '100 g', m: [45, 1, 0, 10] },
        ],
      },
    ],
  },
  C: {
    id: 'C',
    kind: 'Training',
    sub: 'Wrap-based',
    meals: [
      {
        id: 'c1', slot: 'Breakfast', comps: [
          { id: 'c1d', g: 'dairy', mem: 'greek' },
          { id: 'c1w', name: 'Whey', amt: '25 g', m: [98, 20, 1, 2] },
          { id: 'c1b', name: 'Berries', amt: '100 g', m: [45, 1, 0, 10] },
        ],
      },
      { id: 'c2', slot: 'Latte 1', comps: [{ id: 'c2l', g: 'latte', mem: 'semi', u: LATTE_U }] },
      { id: 'c2b', slot: 'Latte 2', comps: [{ id: 'c2bl', g: 'latte', mem: 'semi', u: LATTE_U }] },
      {
        id: 'c3', slot: 'Pre-lift', comps: [
          { id: 'c3c', g: 'carb', mem: 'wrap', u: 2 },
          { id: 'c3p', g: 'lean', mem: 'chicken' },
          { id: 'c3s', name: 'Salad', amt: 'bowl', m: [10, 1, 0, 2] },
          { id: 'c3a', name: 'Avocado', amt: '60 g', m: [96, 1, 9, 5] },
        ],
      },
      {
        id: 'c4', slot: 'Post-lift', comps: [
          { id: 'c4p', g: 'lean', mem: 'diced' },
          { id: 'c4c', g: 'carb', mem: 'rice', u: 1.5 },
          { id: 'c4v', name: 'Broccoli', amt: '200 g', m: [68, 6, 1, 14] },
        ],
      },
      {
        id: 'c5', slot: 'Evening', comps: [
          { id: 'c5e', name: 'Whole eggs', amt: '2', m: [144, 13, 10, 1] },
          { id: 'c5s', name: 'Smoked salmon', amt: '70 g', m: [127, 17, 6, 0] },
          { id: 'c5v', name: 'Spinach', amt: 'handful', m: [15, 1, 0, 2] },
        ],
      },
    ],
  },
};
