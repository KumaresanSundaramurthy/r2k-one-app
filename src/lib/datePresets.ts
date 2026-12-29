/**
 * Date preset definitions — mirrors the CI3 datefilter.js range keys exactly.
 * Used by TransListScreen and Expenses.
 */

export type DatePreset =
  | 'today' | 'yesterday'
  | 'this_week' | 'last_week' | 'last_7_days'
  | 'this_month' | 'previous_month' | 'last_30_days'
  | 'this_quarter' | 'previous_quarter'
  | 'this_year' | 'last_year' | 'last_365_days'
  | 'current_fy' | 'previous_fy'
  | 'custom';

export type PresetItem = { key: DatePreset; label: string; short: string };
export type PresetGroup = { section: string; items: PresetItem[] };

export const PRESET_GROUPS: PresetGroup[] = [
  {
    section: 'Daily',
    items: [
      { key: 'today',     label: 'Today',     short: 'Today' },
      { key: 'yesterday', label: 'Yesterday', short: 'Yest' },
    ],
  },
  {
    section: 'Weekly',
    items: [
      { key: 'this_week',   label: 'This Week',   short: 'Wk' },
      { key: 'last_week',   label: 'Last Week',   short: 'L.Wk' },
      { key: 'last_7_days', label: 'Last 7 Days', short: '7 Days' },
    ],
  },
  {
    section: 'Monthly',
    items: [
      { key: 'this_month',     label: 'This Month',     short: 'Month' },
      { key: 'previous_month', label: 'Previous Month', short: 'P.Mo' },
      { key: 'last_30_days',   label: 'Last 30 Days',   short: '30 Days' },
    ],
  },
  {
    section: 'Quarterly',
    items: [
      { key: 'this_quarter',     label: 'This Quarter',     short: 'Qtr' },
      { key: 'previous_quarter', label: 'Previous Quarter', short: 'P.Qtr' },
    ],
  },
  {
    section: 'Yearly',
    items: [
      { key: 'this_year',     label: 'This Year',     short: 'Year' },
      { key: 'last_year',     label: 'Last Year',     short: 'L.Yr' },
      { key: 'last_365_days', label: 'Last 365 Days', short: '365d' },
    ],
  },
  {
    section: 'Financial Year',
    items: [
      { key: 'current_fy',  label: 'Current FY',  short: 'Cur FY' },
      { key: 'previous_fy', label: 'Previous FY', short: 'Prev FY' },
    ],
  },
  {
    section: 'Custom',
    items: [{ key: 'custom', label: 'Custom Range', short: 'Custom' }],
  },
];

/** Flat map of preset key → { label, short } for quick lookup. */
export const PRESET_MAP: Record<DatePreset, { label: string; short: string }> = {} as never;
for (const g of PRESET_GROUPS) {
  for (const p of g.items) PRESET_MAP[p.key] = { label: p.label, short: p.short };
}

/**
 * Returns YYYY-MM-DD string for a Date object.
 * @param d - input date
 * @returns YYYY-MM-DD
 */
export function ymd(d: Date): string { return d.toISOString().slice(0, 10); }

/**
 * Formats a YYYY-MM-DD date string using a PHP-style format (e.g. 'd M Y').
 * Matches CI3's _transListDateFormat token set exactly.
 * @param dateStr - YYYY-MM-DD or YYYY-MM-DD HH:mm:ss
 * @param fmt - PHP format string (d, j, m, n, Y, y, M, F)
 * @returns formatted date string; returns dateStr unchanged if parsing fails
 */
export function fmtDate(dateStr: string, fmt: string): string {
  if (!dateStr || !fmt) return String(dateStr ?? '').slice(0, 10);
  const raw = String(dateStr).slice(0, 10).split('-');
  if (raw.length !== 3) return String(dateStr).slice(0, 10);
  const yr = parseInt(raw[0], 10);
  const mo = parseInt(raw[1], 10) - 1; // 0-based
  const dy = parseInt(raw[2], 10);
  if (isNaN(yr) || mo < 0 || mo > 11 || isNaN(dy)) return String(dateStr).slice(0, 10);

  const MS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const MF = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  const tk: Record<string, string> = {
    d: String(dy).padStart(2, '0'),
    j: String(dy),
    m: String(mo + 1).padStart(2, '0'),
    n: String(mo + 1),
    Y: String(yr),
    y: String(yr).slice(-2),
    M: MS[mo] ?? '',
    F: MF[mo] ?? '',
  };
  return fmt.replace(/[djmnYyMF]/g, t => tk[t] ?? t);
}

/**
 * Computes DateFrom / DateTo for a given preset key — mirrors CI3 getDateRange().
 * @param preset - date range key
 * @returns DateFrom and DateTo in YYYY-MM-DD, or empty for Custom
 */
export function presetDates(preset: DatePreset): { DateFrom?: string; DateTo?: string } {
  if (preset === 'custom') return {};

  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth(); // 0-based
  const to = ymd(today);

  switch (preset) {
    case 'today': { return { DateFrom: to, DateTo: to }; }

    case 'yesterday': {
      const d = new Date(today); d.setDate(today.getDate() - 1);
      const s = ymd(d); return { DateFrom: s, DateTo: s };
    }

    case 'this_week': {
      const ws = new Date(today); ws.setDate(today.getDate() - today.getDay());
      return { DateFrom: ymd(ws), DateTo: to };
    }

    case 'last_week': {
      const lws = new Date(today); lws.setDate(today.getDate() - today.getDay() - 7);
      const lwe = new Date(lws); lwe.setDate(lws.getDate() + 6);
      return { DateFrom: ymd(lws), DateTo: ymd(lwe) };
    }

    case 'last_7_days': {
      const d = new Date(today); d.setDate(today.getDate() - 6);
      return { DateFrom: ymd(d), DateTo: to };
    }

    case 'this_month': {
      return { DateFrom: ymd(new Date(y, m, 1)), DateTo: to };
    }

    case 'previous_month': {
      return {
        DateFrom: ymd(new Date(y, m - 1, 1)),
        DateTo:   ymd(new Date(y, m, 0)),
      };
    }

    case 'last_30_days': {
      const d = new Date(today); d.setDate(today.getDate() - 29);
      return { DateFrom: ymd(d), DateTo: to };
    }

    case 'this_quarter': {
      const qStart = Math.floor(m / 3) * 3;
      return {
        DateFrom: ymd(new Date(y, qStart, 1)),
        DateTo:   ymd(new Date(y, qStart + 3, 0)),
      };
    }

    case 'previous_quarter': {
      let pqStart = (Math.floor(m / 3) - 1) * 3;
      const pqYear = pqStart < 0 ? y - 1 : y;
      pqStart = ((pqStart % 12) + 12) % 12;
      return {
        DateFrom: ymd(new Date(pqYear, pqStart, 1)),
        DateTo:   ymd(new Date(pqYear, pqStart + 3, 0)),
      };
    }

    case 'this_year':    return { DateFrom: `${y}-01-01`, DateTo: to };
    case 'last_year':    return { DateFrom: `${y - 1}-01-01`, DateTo: `${y - 1}-12-31` };

    case 'last_365_days': {
      const d = new Date(today); d.setDate(today.getDate() - 364);
      return { DateFrom: ymd(d), DateTo: to };
    }

    case 'current_fy': {
      const fyY = m >= 3 ? y : y - 1;
      return { DateFrom: `${fyY}-04-01`, DateTo: `${fyY + 1}-03-31` };
    }

    case 'previous_fy': {
      const fyY = (m >= 3 ? y : y - 1) - 1;
      return { DateFrom: `${fyY}-04-01`, DateTo: `${fyY + 1}-03-31` };
    }

    default: return {};
  }
}
