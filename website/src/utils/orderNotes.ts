import { DEFAULT_MEAL_TIMES, MEAL_SESSION_ORDER, PREFERENCE_CATEGORIES } from './mealSessions';
import { normalizeDateOnly, parseDateOnlyLocal, todayDateOnlyLocal } from './dateOnly';

export type DispatchItemStatus = 'pending' | 'packed' | 'dispatched' | 'served';
export type DispatchPhase = 'planned' | 'preparing' | 'out_for_delivery' | 'completed';

export type MealSessionSchedule = {
  timeFrom: string | null;
  timeTo: string | null;
};

export type OrderExtraItem = {
  id: string;
  title: string;
  description: string;
  /** Price for this extra line — included in order copy overall total */
  amount?: number | null;
  /** Client selected this extra — checkbox on order page */
  enabled?: boolean;
  /** User-added row (not from preset list) */
  isCustom?: boolean;
  quantity: string;
  /** When set, this line is the order copy overall total (not added on top of sessions). */
  overallTotal?: boolean;
};

export const DEFAULT_ORDER_EXTRA_PRESETS = [
  'Tat Paniyaram',
  'Vratha Paniyaram Box',
  'Kobri Design',
  'Gopura',
  'Theratti Paal',
  'Sweet Box',
  'Thambula',
  'Banana for Varapooje',
  'Thambula for Gents',
] as const;

function extraItemEnabled(row: OrderExtraItem): boolean {
  if (row.enabled === true) return true;
  if (row.enabled === false) return false;
  return Boolean(row.description.trim() || row.quantity.trim());
}

export function mergeOrderExtraItems(saved: OrderExtraItem[] | undefined): OrderExtraItem[] {
  const savedRows = saved ?? [];
  const byTitle = new Map(savedRows.map((row) => [row.title.trim().toLowerCase(), row]));
  const presetTitles = new Set(DEFAULT_ORDER_EXTRA_PRESETS.map((t) => t.toLowerCase()));

  const presets = DEFAULT_ORDER_EXTRA_PRESETS.map((title, index) => {
    const existing = byTitle.get(title.toLowerCase());
    if (existing) {
      return {
        ...existing,
        title,
        enabled: extraItemEnabled(existing),
        isCustom: false,
      };
    }
    return {
      id: `preset_${index}`,
      title,
      description: '',
      quantity: '',
      amount: null,
      enabled: false,
      isCustom: false,
    };
  });

  const custom = savedRows
    .filter((row) => !presetTitles.has(row.title.trim().toLowerCase()))
    .map((row) => ({
      ...row,
      enabled: extraItemEnabled(row),
      isCustom: true,
    }));

  return [...presets, ...custom];
}

export function activeOrderExtraItems(items: OrderExtraItem[] | undefined): OrderExtraItem[] {
  return mergeOrderExtraItems(items).filter((row) => row.enabled && row.title.trim());
}

const AUTHORITATIVE_TOTAL_EXTRA =
  /\b(grand\s*total|overall\s*total|total\s*amount|total\s*bill|contract\s*total|final\s*total|package\s*total)\b/i;

/** Extra line that states the full order value (not an add-on to session totals). */
export function isAuthoritativeTotalExtra(row: OrderExtraItem): boolean {
  const title = row.title.trim();
  if (!title) return false;
  if (AUTHORITATIVE_TOTAL_EXTRA.test(title)) return true;
  if (/^total$/i.test(title)) return true;
  const desc = row.description.trim();
  return desc ? AUTHORITATIVE_TOTAL_EXTRA.test(desc) : false;
}

/** Grand-total / overall-total line — footer uses this amount only (no session + extras sum). */
export function isOverallTotalExtra(row: OrderExtraItem): boolean {
  if (row.overallTotal === true) return true;
  if (isAuthoritativeTotalExtra(row)) return true;
  return /\bgrand\s*total\b/i.test(row.title.trim());
}

/** Amount from the grand-total extra row (last match wins). */
export function overallTotalFromExtras(extras: OrderExtras): number | null {
  if (!extras.extrasEnabled) return null;
  const amounts = activeOrderExtraItems(extras.extraItems)
    .filter(isOverallTotalExtra)
    .map((row) => row.amount)
    .filter((a): a is number => typeof a === 'number' && !Number.isNaN(a) && a > 0);
  if (amounts.length === 0) return null;
  return amounts[amounts.length - 1];
}

/** @deprecated use overallTotalFromExtras */
export function authoritativeTotalFromExtras(extras: OrderExtras): number | null {
  return overallTotalFromExtras(extras);
}

export function sumExtraItemAmounts(items: OrderExtraItem[] | undefined): number | null {
  const amounts = activeOrderExtraItems(items)
    .map((row) => row.amount)
    .filter((a): a is number => a != null && !Number.isNaN(a) && a > 0);
  if (amounts.length === 0) return null;
  return amounts.reduce((sum, amount) => sum + amount, 0);
}

/** Extras that add to session totals (excludes grand-total / contract lines). */
export function sumBillableExtraItemAmounts(items: OrderExtraItem[] | undefined): number | null {
  const amounts = activeOrderExtraItems(items)
    .filter((row) => !isOverallTotalExtra(row))
    .map((row) => row.amount)
    .filter((a): a is number => a != null && !Number.isNaN(a) && a > 0);
  if (amounts.length === 0) return null;
  return amounts.reduce((sum, amount) => sum + amount, 0);
}

export const SERVING_STYLES = ['Buffet', 'Plantain leaf', 'Thali'] as const;
export type ServingStyle = (typeof SERVING_STYLES)[number];

export function normalizeServingStyle(value: unknown): ServingStyle | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return (SERVING_STYLES as readonly string[]).includes(trimmed)
    ? (trimmed as ServingStyle)
    : null;
}

export type MenuColumn = {
  id: string;
  date: string;
  sessionLabel: string;
  baseSession: string;
  pax: number | null;
  timeFrom: string | null;
  timeTo: string | null;
  /** Total amount for this session column (not per dish). */
  amount: number | null;
  /** How this session is served: Buffet / Plantain leaf / Thali */
  servingStyle?: ServingStyle | null;
  subcategoriesEnabled?: boolean;
};

export type OrderExtras = {
  dietary: string[];
  liveCounters: string[];
  addOns: string[];
  scheduleDateFrom?: string | null;
  scheduleDateTo?: string | null;
  /** @deprecated use mealSchedules */
  scheduleTimeFrom?: string | null;
  /** @deprecated use mealSchedules */
  scheduleTimeTo?: string | null;
  mealSchedules?: Record<string, MealSessionSchedule>;
  /** Excel-style columns: date + session label + pax/time per column */
  menuColumns?: MenuColumn[];
  /** Maps enquiry dish line id → menu column id */
  dishCategories?: Record<string, string>;
  dishColumns?: Record<string, string>;
  /** Optional wedding extras (paniyaram, thambula, sweet box, etc.) */
  extrasEnabled?: boolean;
  extraItems?: OrderExtraItem[];
  /** Extra meal sessions beyond Breakfast…Dessert (e.g. High Tea, Midnight Snacks) */
  customSessions?: string[];
  /** Regional cuisine style(s) — printed on kitchen / order copy before the menu */
  regionalStyle?: string | null;
  /** Multiple styles on one order (legacy multi-select). Prefer regionalStylesByDate. */
  regionalStyles?: string[];
  /** Per-day cuisine style: YYYY-MM-DD → style label (e.g. day1 Kerala, day2 Tamil Nadu). */
  regionalStylesByDate?: Record<string, string>;
  /** Google Maps link — QR printed at bottom of kitchen copy only */
  venueMapLink?: string | null;
  /** @deprecated use assignedWorkerIds */
  primaryWorkerId?: string | null;
  assignedWorkerIds?: string[];
  /** Headcount for staff roles like Extra cleaners / Extra servers (workerId → count). */
  staffHeadcounts?: Record<string, number>;
  dispatchPhase?: DispatchPhase;
  itemDispatch?: Record<string, DispatchItemStatus>;
  /** Manual booked total when menu math should not be used (optional). */
  bookedTotalOverride?: number | null;
};

export function resolveAssignedWorkerIds(extras: OrderExtras): string[] {
  const ids = Array.isArray(extras.assignedWorkerIds)
    ? extras.assignedWorkerIds.filter(Boolean)
    : [];
  if (ids.length === 0 && extras.primaryWorkerId) {
    return [extras.primaryWorkerId];
  }
  return ids;
}

/** Unique cuisine styles for an order (supports multi-select + legacy single field). */
export function resolveRegionalStyles(extras: OrderExtras): string[] {
  const byDate = Object.values(extras.regionalStylesByDate ?? {})
    .map((s) => s.trim())
    .filter(Boolean);
  if (byDate.length > 0) return [...new Set(byDate)];

  const fromList = Array.isArray(extras.regionalStyles)
    ? extras.regionalStyles.map((s) => s.trim()).filter(Boolean)
    : [];
  if (fromList.length > 0) {
    return [...new Set(fromList)];
  }
  const legacy = extras.regionalStyle?.trim();
  return legacy ? [legacy] : [];
}

/** Style for a specific service day (YYYY-MM-DD). Only explicit per-day values — never auto-fill all days. */
export function resolveStyleForDate(extras: OrderExtras, date: string): string | null {
  const key = date.slice(0, 10);
  return extras.regionalStylesByDate?.[key]?.trim() || null;
}

/** Expand Event schedule from/to into inclusive YYYY-MM-DD days. Empty if unset. */
export function expandScheduleDateRange(extras: OrderExtras): string[] {
  const from = normalizeDateOnly(extras.scheduleDateFrom);
  const to = normalizeDateOnly(extras.scheduleDateTo ?? extras.scheduleDateFrom);
  if (!from || !to) return [];
  const cursor = parseDateOnlyLocal(from);
  const end = parseDateOnlyLocal(to);
  if (!cursor || !end) return [];
  const dates: string[] = [];
  const walk = new Date(cursor);
  while (walk <= end) {
    dates.push(normalizeDateOnly(
      `${walk.getFullYear()}-${String(walk.getMonth() + 1).padStart(2, '0')}-${String(walk.getDate()).padStart(2, '0')}`,
    ));
    walk.setDate(walk.getDate() + 1);
  }
  return dates;
}

/** Event days for styles / menu day chips.
 * Prefer the Event schedule range when set; do not mix in the original enquiry eventDate. */
export function eventDatesForStyles(
  extras: OrderExtras,
  eventDate: string | null | undefined,
): string[] {
  const scheduled = expandScheduleDateRange(extras);
  if (scheduled.length > 0) return scheduled;

  const dates = new Set<string>();
  for (const col of extras.menuColumns ?? []) {
    if (col.date) dates.add(normalizeDateOnly(col.date));
  }
  for (const key of Object.keys(extras.regionalStylesByDate ?? {})) {
    if (key) dates.add(normalizeDateOnly(key));
  }
  if (eventDate) dates.add(normalizeDateOnly(eventDate));
  if (dates.size === 0) {
    dates.add(todayDateOnlyLocal());
  }
  return [...dates].sort();
}

const EMPTY: OrderExtras = {
  dietary: [],
  liveCounters: [],
  addOns: [],
  scheduleDateFrom: null,
  scheduleDateTo: null,
  scheduleTimeFrom: null,
  scheduleTimeTo: null,
  mealSchedules: {},
  primaryWorkerId: null,
  assignedWorkerIds: [],
  dispatchPhase: 'planned',
  itemDispatch: {},
};

function hasStructuredNotes(parsed: Partial<OrderExtras>): boolean {
  return (
    'dietary' in parsed ||
    'liveCounters' in parsed ||
    'addOns' in parsed ||
    'scheduleDateFrom' in parsed ||
    'scheduleDateTo' in parsed ||
    'scheduleTimeFrom' in parsed ||
    'scheduleTimeTo' in parsed ||
    'mealSchedules' in parsed ||
    'menuColumns' in parsed ||
    'dishCategories' in parsed ||
    'dishColumns' in parsed ||
    'extrasEnabled' in parsed ||
    'extraItems' in parsed ||
    'customSessions' in parsed ||
    'regionalStyle' in parsed ||
    'regionalStyles' in parsed ||
    'regionalStylesByDate' in parsed ||
    'venueMapLink' in parsed ||
    'primaryWorkerId' in parsed ||
    'assignedWorkerIds' in parsed ||
    'staffHeadcounts' in parsed ||
    'dispatchPhase' in parsed ||
    'itemDispatch' in parsed ||
    'bookedTotalOverride' in parsed
  );
}

export function parseOrderNotes(notes: string | null | undefined): OrderExtras {
  if (!notes?.trim()) return { ...EMPTY };
  try {
    const parsed = JSON.parse(notes) as Partial<OrderExtras>;
    if (parsed && typeof parsed === 'object' && hasStructuredNotes(parsed)) {
      return {
        dietary: Array.isArray(parsed.dietary) ? parsed.dietary.filter(Boolean) : [],
        liveCounters: Array.isArray(parsed.liveCounters) ? parsed.liveCounters.filter(Boolean) : [],
        addOns: Array.isArray(parsed.addOns) ? parsed.addOns.filter(Boolean) : [],
        scheduleDateFrom: parsed.scheduleDateFrom ?? null,
        scheduleDateTo: parsed.scheduleDateTo ?? null,
        scheduleTimeFrom: parsed.scheduleTimeFrom ?? null,
        scheduleTimeTo: parsed.scheduleTimeTo ?? null,
        mealSchedules: parsed.mealSchedules ?? {},
        menuColumns: parsed.menuColumns ?? [],
        dishCategories: parsed.dishCategories ?? {},
        dishColumns: parsed.dishColumns ?? {},
        extrasEnabled: parsed.extrasEnabled ?? false,
        extraItems: Array.isArray(parsed.extraItems) ? parsed.extraItems : [],
        customSessions: Array.isArray(parsed.customSessions)
          ? parsed.customSessions.map((s) => String(s).trim()).filter(Boolean)
          : [],
        regionalStyle: parsed.regionalStyle ?? null,
        regionalStyles: Array.isArray(parsed.regionalStyles)
          ? parsed.regionalStyles.map((s) => String(s).trim()).filter(Boolean)
          : parsed.regionalStyle?.trim()
            ? [parsed.regionalStyle.trim()]
            : [],
        regionalStylesByDate:
          parsed.regionalStylesByDate && typeof parsed.regionalStylesByDate === 'object'
            ? Object.fromEntries(
                Object.entries(parsed.regionalStylesByDate)
                  .map(([k, v]) => [String(k).slice(0, 10), String(v ?? '').trim()] as const)
                  .filter(([, v]) => Boolean(v)),
              )
            : {},
        venueMapLink: parsed.venueMapLink ?? null,
        primaryWorkerId: parsed.primaryWorkerId ?? null,
        assignedWorkerIds: Array.isArray(parsed.assignedWorkerIds)
          ? parsed.assignedWorkerIds.filter(Boolean)
          : parsed.primaryWorkerId
            ? [parsed.primaryWorkerId]
            : [],
        staffHeadcounts:
          parsed.staffHeadcounts && typeof parsed.staffHeadcounts === 'object'
            ? Object.fromEntries(
                Object.entries(parsed.staffHeadcounts)
                  .map(([k, v]) => [k, Math.max(0, Math.floor(Number(v) || 0))] as const)
                  .filter(([, n]) => n > 0),
              )
            : {},
        dispatchPhase: parsed.dispatchPhase ?? 'planned',
        itemDispatch: parsed.itemDispatch ?? {},
        bookedTotalOverride:
          typeof parsed.bookedTotalOverride === 'number' && !Number.isNaN(parsed.bookedTotalOverride)
            ? Math.max(0, parsed.bookedTotalOverride)
            : null,
      };
    }
  } catch {
    /* plain text fallback */
  }
  return {
    dietary: notes.split('\n').map((l) => l.trim()).filter(Boolean),
    liveCounters: [],
    addOns: [],
  };
}

export function serializeOrderNotes(extras: OrderExtras): string {
  return JSON.stringify(extras);
}

export function formatOrderId(id: string): string {
  const tail = id.replace(/\W/g, '').slice(-6).toUpperCase();
  return `ORD-${tail || '000'}`;
}

export function toDateInputValue(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return '';
  return isoOrDate.slice(0, 10);
}

export function formatScheduleTime(value: string | null | undefined): string {
  if (!value) return '';
  const [h, m] = value.split(':');
  const hour = Number(h);
  if (Number.isNaN(hour)) return value;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${m ?? '00'} ${suffix}`;
}

export function formatMealTimeRange(schedule: MealSessionSchedule | null | undefined): string {
  if (!schedule?.timeFrom || !schedule?.timeTo) return '';
  return `${formatScheduleTime(schedule.timeFrom)} – ${formatScheduleTime(schedule.timeTo)}`;
}

export function resolveMealSchedules(extras: OrderExtras): Record<string, MealSessionSchedule> {
  const merged: Record<string, MealSessionSchedule> = {};
  for (const [session, defaults] of Object.entries(DEFAULT_MEAL_TIMES)) {
    merged[session] = {
      timeFrom: defaults.timeFrom,
      timeTo: defaults.timeTo,
    };
  }
  if (extras.mealSchedules) {
    for (const [session, slot] of Object.entries(extras.mealSchedules)) {
      merged[session] = {
        timeFrom: slot.timeFrom ?? merged[session]?.timeFrom ?? null,
        timeTo: slot.timeTo ?? merged[session]?.timeTo ?? null,
      };
    }
  }
  if (extras.scheduleTimeFrom && extras.scheduleTimeTo && !extras.mealSchedules?.Breakfast) {
    merged.Breakfast = {
      timeFrom: extras.scheduleTimeFrom,
      timeTo: extras.scheduleTimeTo,
    };
  }
  return merged;
}

export function mealSchedulesForSave(
  sessions: Record<string, { timeFrom: string; timeTo: string }>,
): Record<string, MealSessionSchedule> {
  const out: Record<string, MealSessionSchedule> = {};
  for (const [session, slot] of Object.entries(sessions)) {
    if (slot.timeFrom || slot.timeTo) {
      out[session] = { timeFrom: slot.timeFrom || null, timeTo: slot.timeTo || null };
    }
  }
  return out;
}

export function groupMenuItems(dishes: { category: string }[]): string[] {
  const cats = [...new Set(dishes.map((d) => d.category))].filter(
    (c) => !PREFERENCE_CATEGORIES.has(c),
  );
  return cats.sort((a, b) => {
    const ia = MEAL_SESSION_ORDER.indexOf(a);
    const ib = MEAL_SESSION_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'CONVERTED':
      return 'Confirmed';
    case 'CONTACTED':
      return 'In progress';
    case 'SEEN':
      return 'Seen';
    case 'NOT_CONVERTED':
    case 'CLOSED':
      return 'Not converted';
    default:
      return 'New';
  }
}
