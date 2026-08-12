import { describe, expect, it } from 'vitest';
import { today } from './plan';
import { addDays, diffDays, dowIndex } from './dates';
import { demoState, emptyState, DEMO_SPAN } from './seed';
import {
  adherence, consumed, currentBlock, dayNum, isFlex, mealMacros, planned, projDate,
  resolveComp, scaleAmt, series, weeklyRate,
} from './selectors';
import { TEMPLATES, withSplitLattes } from './plan';
import {
  addFood, fixedKey, foodValue, groupOf, isEdited, memberKey, planFood, removeFood, resetFood,
  saveFood,
} from './foods';
import type { Comp, FoodValue, Macro, SwapMember, TemplateId } from './types';

/** A component by id, so a test never depends on where it sits in the template. */
const compOf = (t: TemplateId, compId: string): Comp => {
  const c = TEMPLATES[t].meals.flatMap((m) => m.comps).find((x) => x.id === compId);
  if (!c) throw new Error(`no component ${compId} in template ${t}`);
  return c;
};

describe('today()', () => {
  it('is a local calendar date, not a UTC shift', () => {
    const d = new Date();
    const expected = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
    expect(today()).toBe(expected);
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('date maths', () => {
  it('survives a DST boundary', () => {
    // UK clocks go forward on 2026-03-29. Adding a day must still add one day.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('indexes weekdays Monday-first', () => {
    expect(dowIndex('2026-08-03')).toBe(0); // Monday
    expect(dowIndex('2026-08-09')).toBe(6); // Sunday
    expect(isFlex('2026-08-09')).toBe(true);
    expect(isFlex('2026-08-03')).toBe(false);
  });
});

describe('demo history', () => {
  const t = today();
  const s = demoState(t);

  it('ends today and starts DEMO_SPAN days earlier', () => {
    expect(Object.keys(s.days)).toHaveLength(DEMO_SPAN);
    expect(s.settings.startDate).toBe(addDays(t, -(DEMO_SPAN - 1)));
    expect(s.days[t]).toBeDefined();
    expect(dayNum(s, t)).toBe(DEMO_SPAN);
  });

  it('leaves this morning unweighed so there is something to log', () => {
    expect(s.weighIns).toHaveLength(10);
    expect(s.weighIns.some((w) => w.date === t)).toBe(false);
  });

  it('logs flex days by hand and template days by ticking', () => {
    for (const [key, day] of Object.entries(s.days)) {
      if (isFlex(key)) {
        expect(day.done).toHaveLength(0);
        expect(day.manual.length).toBeGreaterThan(0);
      } else {
        expect(day.manual).toHaveLength(0);
      }
    }
  });

  it('stamps every row so the first sync pushes it', () => {
    const rows = [
      s.settings.updatedAt,
      ...Object.values(s.days).map((d) => d.updatedAt),
      ...s.weighIns.map((w) => w.updatedAt),
    ];
    for (const r of rows) expect(Date.parse(r)).not.toBeNaN();
  });
});

describe('empty state', () => {
  it('starts today with nothing logged', () => {
    const s = emptyState('2026-08-04');
    expect(s.settings.startDate).toBe('2026-08-04');
    expect(s.days).toEqual({});
    expect(s.weighIns).toEqual([]);
    expect(dayNum(s, '2026-08-04')).toBe(1);
    expect(currentBlock(s, '2026-08-04')).toBe(0);
  });

  it('never reports a negative block for a future start date', () => {
    const s = emptyState('2026-09-01');
    expect(currentBlock(s, '2026-08-04')).toBe(0);
  });
});

describe('trend maths', () => {
  const s = demoState('2026-08-04');

  it('marks a rolling mean provisional until it has seven readings', () => {
    const pts = series(s);
    expect(pts.slice(0, 6).every((p) => p.prov)).toBe(true);
    expect(pts.slice(6).every((p) => !p.prov)).toBe(true);
    expect(pts[0].avg).toBeCloseTo(90.0, 5);
  });

  it('reads a loss as a positive weekly rate', () => {
    const rate = weeklyRate(s);
    expect(rate).not.toBeNull();
    expect(rate as number).toBeCloseTo(1.17, 2);
  });

  it('has no rate until two settled means exist', () => {
    const thin = { ...s, weighIns: s.weighIns.slice(0, 7) };
    expect(weeklyRate(thin)).toBeNull();
  });
});

describe('projection', () => {
  it('projects forward from today at the given rate', () => {
    // 4 kg to lose at 1 kg/week is 28 days.
    expect(projDate(88, 84, 1, '2026-08-04')).toBe('1 Sep 2026');
  });

  it('refuses to project without a usable rate', () => {
    expect(projDate(88, 84, null, '2026-08-04')).toBe('—');
    expect(projDate(88, 84, 0, '2026-08-04')).toBe('—');
    expect(projDate(88, 84, -1, '2026-08-04')).toBe('—');
    // Already at goal.
    expect(projDate(84, 88, 1, '2026-08-04')).toBe('—');
  });
});

describe('plan resolution', () => {
  const s = emptyState('2026-08-04');

  it('scales a serving string', () => {
    expect(scaleAmt('100 g', 1.5)).toBe('150 g');
    expect(scaleAmt('1 wrap', 2)).toBe('2 wraps');
    expect(scaleAmt('1 wrap', 1)).toBe('1 wrap');
    expect(scaleAmt('2 × 182 kcal', 1)).toBe('2 × 182 kcal');
  });

  it('falls back to the template default when a day has no swap', () => {
    const comp = compOf('A', 'a3c'); // pre-lift carb, rice at 1.5x
    const r = resolveComp(s, comp, '2026-08-04');
    expect(r.memId).toBe('rice');
    expect(r.amt).toBe('150 g');
    expect(r.m[0]).toBe(195);
    expect(r.sw).toBe(true);
  });

  it('honours a per-day swap', () => {
    const withSwap = {
      ...s,
      days: {
        '2026-08-04': {
          steps: 0, strength: null, swaps: { a3c: 'potato' }, done: [], manual: [],
          updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    };
    const comp = compOf('A', 'a3c');
    expect(resolveComp(withSwap, comp, '2026-08-04').memId).toBe('potato');
    // A different day is unaffected.
    expect(resolveComp(withSwap, comp, '2026-08-05').memId).toBe('rice');
  });

  it('counts only ticked meals as consumed', () => {
    const key = '2026-08-04'; // Tuesday -> template C
    const none = consumed(s, key);
    expect(none).toEqual([0, 0, 0, 0]);

    const oneMeal = {
      ...s,
      days: {
        [key]: {
          steps: 0, strength: null, swaps: {}, done: ['c1'], manual: [],
          updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    };
    expect(consumed(oneMeal, key)[0]).toBeGreaterThan(0);
    expect(consumed(oneMeal, key)[0]).toBeLessThan(planned(oneMeal, key)[0]);
  });

  it('adds food logged by hand to the ticked meals of a template day', () => {
    const key = '2026-08-04'; // Tuesday -> template C
    const ticked = {
      ...s,
      days: {
        [key]: {
          steps: 0, strength: null as null, swaps: {}, done: ['c1'], manual: [],
          updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    };
    const withOther = {
      ...ticked,
      days: {
        [key]: {
          ...ticked.days[key],
          manual: [{ id: 'x', name: 'Pint', m: [210, 2, 0, 17] as Macro }],
        },
      },
    };
    const base = consumed(ticked, key);
    expect(consumed(withOther, key))
      .toEqual([base[0] + 210, base[1] + 2, base[2], base[3] + 17]);
    // The template itself is untouched by what was eaten beside it.
    expect(planned(withOther, key)).toEqual(planned(ticked, key));
  });

  it('splits the day\'s lattes into two meals of half the pair', () => {
    const key = '2026-08-04'; // Tuesday -> template C
    const lattes = TEMPLATES.C.meals.filter((m) => m.slot.startsWith('Latte'));
    expect(lattes.map((m) => m.slot)).toEqual(['Latte 1', 'Latte 2']);

    const one = mealMacros(s, lattes[0], key);
    const pair = groupOf(s.settings, 'latte').members.find((m) => m.id === 'semi') as SwapMember;
    expect(one).toEqual(pair.m.map((v) => v / 2));
    expect(resolveComp(s, lattes[0].comps[0], key).amt).toBe('1 × 140 kcal');

    // Each is ticked, and swapped, on its own.
    const first = {
      ...s,
      days: {
        [key]: {
          steps: 0, strength: null as null, swaps: { [lattes[0].comps[0].id]: 'black' },
          done: [lattes[0].id], manual: [], updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    };
    expect(resolveComp(first, lattes[0].comps[0], key).memId).toBe('black');
    expect(resolveComp(first, lattes[1].comps[0], key).memId).toBe('semi');
    expect(consumed(first, key)).toEqual(mealMacros(first, lattes[0], key));
  });

  it('credits both lattes on a day ticked before they were split', () => {
    expect(withSplitLattes(['c1', 'c2'])).toEqual(['c1', 'c2', 'c2b']);
    // Already split, or never ticked: left alone.
    expect(withSplitLattes(['c1', 'c2', 'c2b'])).toEqual(['c1', 'c2', 'c2b']);
    expect(withSplitLattes(['c1'])).toEqual(['c1']);
  });

  it('budgets a flex day against the raw targets', () => {
    const sunday = '2026-08-09';
    expect(isFlex(sunday)).toBe(true);
    expect(planned(s, sunday)).toEqual([1850, 180, 56, 155]);
  });
});

describe('your own food figures', () => {
  const base = emptyState('2026-08-04');
  const carb = compOf('A', 'a3c');    // pre-lift rice at 1.5x
  const eggsA = compOf('A', 'a1e');   // whole eggs, 3
  const eggsB = compOf('B', 'b1e');   // the same eggs, template B

  const withSettings = (patch: Partial<typeof base.settings>) =>
    ({ ...base, settings: { ...base.settings, ...patch } });

  it('resolves a swap member through the edit, scaled by the component', () => {
    const s = withSettings(
      saveFood(base.settings, memberKey('rice'), {
        name: 'Tilda basmati', per: '100 g', m: [143, 3, 1, 31],
      }),
    );
    const r = resolveComp(s, carb, '2026-08-04');
    expect(r.name).toBe('Tilda basmati');
    expect(r.amt).toBe('150 g');
    expect(r.m).toEqual([215, 5, 2, 47]);
  });

  it('applies one edit of a fixed item to every template using it', () => {
    const s = withSettings(
      saveFood(base.settings, fixedKey('Whole eggs', '3'), {
        name: 'Burford Browns', per: '3', m: [240, 21, 17, 1],
      }),
    );
    for (const comp of [eggsA, eggsB]) {
      const r = resolveComp(s, comp, '2026-08-04');
      expect(r.name).toBe('Burford Browns');
      expect(r.m).toEqual([240, 21, 17, 1]);
    }
    // The two-egg portion in template C is a different food and is untouched.
    expect(resolveComp(s, compOf('C', 'c5e'), '2026-08-04').m).toEqual([144, 13, 10, 1]);
  });

  it('moves the day total by exactly the difference', () => {
    const before = planned(base, '2026-08-04');
    const s = withSettings(
      saveFood(base.settings, fixedKey('Avocado', '80 g'), {
        name: 'Avocado', per: '80 g', m: [148, 2, 14, 7] as Macro,
      }),
    );
    // Tuesday is template C, which uses the 60 g avocado — the 80 g one is A and B.
    expect(planned(s, '2026-08-04')).toEqual(before);
    expect(planned(s, '2026-08-03')[0] - planned(base, '2026-08-03')[0]).toBe(20);
  });

  it('offers a food you added in its group, and resolves a day swapped onto it', () => {
    const added = addFood(base.settings, 'dairy', {
      name: 'Skyr, 0%', per: '200 g', m: [128, 22, 0, 8],
    });
    const s = withSettings(added);
    const mine = (added.customFoods ?? [])[0];

    expect(groupOf(s.settings, 'dairy').members.map((m) => m.name)).toContain('Skyr, 0%');

    const evening = compOf('A', 'a5d');
    const day = {
      ...s,
      days: {
        '2026-08-03': {
          steps: 0, strength: null as null, swaps: { [evening.id]: mine.id },
          done: [], manual: [], updatedAt: '2026-08-03T00:00:00.000Z',
        },
      },
    };
    expect(resolveComp(day, evening, '2026-08-03').m).toEqual([128, 22, 0, 8]);
  });

  it('drops an edit that restates the plan rather than storing a no-op', () => {
    const plan = planFood(memberKey('rice')) as FoodValue;
    expect(saveFood(base.settings, memberKey('rice'), plan).foods).toEqual({});

    const edited = { ...base.settings, ...saveFood(base.settings, memberKey('rice'), { ...plan, m: [140, 3, 0, 30] }) };
    expect(isEdited(edited, memberKey('rice'))).toBe(true);
    expect(foodValue(edited, memberKey('rice'))?.name).toBe(plan.name);

    const reset = { ...edited, ...resetFood(edited, memberKey('rice')) };
    expect(isEdited(reset, memberKey('rice'))).toBe(false);
    expect(resolveComp({ ...base, settings: reset }, carb, '2026-08-04').m[0]).toBe(195);
  });

  it('falls back to the template default when a food you added is removed', () => {
    const added = addFood(base.settings, 'carb', { name: 'Aldi wrap', per: '1 wrap', m: [98, 4, 2, 16] });
    const mine = (added.customFoods ?? [])[0];
    const settings = { ...base.settings, ...added };

    const s = {
      ...base,
      settings: { ...settings, ...removeFood(settings, memberKey(mine.id)) },
      days: {
        '2026-08-04': {
          steps: 0, strength: null as null, swaps: { a3c: mine.id },
          done: [], manual: [], updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    };
    expect(resolveComp(s, carb, '2026-08-04').memId).toBe('rice');
  });
});

describe('adherence', () => {
  const key = '2026-08-04';
  const base = emptyState('2026-08-04');

  it('scores a day on the share of its template ticked', () => {
    const all = TEMPLATES.C.meals.map((m) => m.id);
    const s = (done: string[]) => ({
      ...base,
      days: {
        [key]: {
          steps: 0, strength: null as null, swaps: {}, done,
          manual: [], updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    });
    expect(adherence(s(all), [key])).toBe(100);
    expect(adherence(s(all.slice(0, all.length - 1)), [key])).toBe(83);
    // An id from an older plan cannot push a day past a full one.
    expect(adherence(s([...all, 'gone']), [key])).toBe(100);
  });

  it('scores a flex day on calories against target', () => {
    const sunday = '2026-08-09';
    const s = {
      ...base,
      days: {
        [sunday]: {
          steps: 0, strength: null, swaps: {}, done: [],
          manual: [{ id: 'x', name: 'Food', m: [925, 90, 28, 78] as [number, number, number, number] }],
          updatedAt: '2026-08-09T00:00:00.000Z',
        },
      },
    };
    // 925 of an 1850 target is half the day.
    expect(adherence(s, [sunday])).toBe(50);
  });

  it('scores a template day on ticked meals, not on what was eaten beside them', () => {
    const day = (manual: Macro[]) => ({
      ...base,
      days: {
        [key]: {
          steps: 0, strength: null as null, swaps: {}, done: ['c1'],
          manual: manual.map((m, i) => ({ id: `x${i}`, name: 'Pint', m })),
          updatedAt: '2026-08-04T00:00:00.000Z',
        },
      },
    });
    expect(adherence(day([[210, 2, 0, 17]]), [key])).toBe(adherence(day([]), [key]));
  });

  it('ignores days with nothing logged', () => {
    expect(adherence(base, [key, '2026-08-05'])).toBe(0);
  });
});
