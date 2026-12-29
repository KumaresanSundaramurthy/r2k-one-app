import { getItem, setItem, removeItem } from './storage';
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';

const TOKEN_KEY = 'r2k.auth.token';

/** Thrown for API-level failures (Error:true bodies, 4xx/5xx, timeouts). */
export class ApiError extends Error {
  status: number;
  tokenExpired: boolean;
  constructor(message: string, status = 0, tokenExpired = false) {
    super(message);
    this.status = status;
    this.tokenExpired = tokenExpired;
  }
}

/** Set by the auth provider so the client can force a re-login on 401. */
export let onUnauthorized: () => void = () => {};
export const setOnUnauthorized = (fn: () => void) => { onUnauthorized = fn; };

/**
 * Session JWT is persisted on device (keystore-backed). The SERVER decides validity:
 * mobile sessions live MOBILE_EXPIRE_SECS (days); a revoked/expired token simply
 * fails the startup session check and the app shows the login screen.
 */
let accessToken: string | null = null;
export const loadToken = async (): Promise<string | null> => {
  accessToken = await getItem(TOKEN_KEY);
  return accessToken;
};
export const saveToken = async (token: string) => {
  accessToken = token;
  await setItem(TOKEN_KEY, token);
};
export const clearToken = async () => {
  accessToken = null;
  await removeItem(TOKEN_KEY);
};

type ApiResult = Record<string, any>;

/** The ERP API answers {Error:false, ...} on success, {Error:true, Message} on failure. */
async function request(path: string, opts: { method?: string; query?: Record<string, unknown>; body?: Record<string, unknown> } = {}): Promise<ApiResult> {
  let url = API_BASE_URL.replace(/\/+$/, '') + '/' + path.replace(/^\/+/, '');
  if (opts.query) {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(opts.query)) {
      if (v === undefined || v === null) continue;
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(typeof v === 'object' ? JSON.stringify(v) : String(v))}`);
    }
    if (parts.length) url += '?' + parts.join('&');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        // Marks every app request: logins land in the APP session slot so the browser (WEB slot)
        // is never terminated by an app sign-in, and vice-versa.
        'X-R2K-Client': 'app',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch (e: any) {
    clearTimeout(timer);
    throw new ApiError(
      e?.name === 'AbortError' ? 'Request timed out. Check your connection.' : 'Cannot reach the server. Is the API running?',
    );
  }
  clearTimeout(timer);

  let json: ApiResult = {};
  try { json = await res.json(); } catch { /* non-JSON body */ }

  if (res.status === 401) {
    const expired = !!json.tokenExpired || !!json.sessionExpired;
    if (expired) onUnauthorized();
    throw new ApiError(json.message || json.Message || 'Session expired. Please sign in again.', 401, expired);
  }
  if (!res.ok) throw new ApiError(json.message || json.Message || `Request failed (${res.status})`, res.status);
  if (json.Error) throw new ApiError(json.Message || 'Something went wrong.', res.status);
  return json;
}

/* -- Auth -- */

export type Session = {
  User: { UserUID: number; RoleUID: number; UserName: string; FullName: string };
  Org: { OrgUID: number; OrgName: string; OrgToken: string; BranchUID: number };
  GenSettings: Record<string, any>;
};

export type IdentifiedUser = {
  username: string;
  displayName: string;
  imageUrl: string | null;
  avatarLetter: string;
  loginToken: string;
  loginTokenExpiresIn: number;
};

/** Org logo + whether the org requires the OTP step (the CI3 login page reads the same). */
export async function getLoginConfig(): Promise<{ orgLogo: string; twoStepLogin: boolean }> {
  const r = await request('api/auth/login/config');
  return { orgLogo: r.orgLogo ?? '', twoStepLogin: !!r.twoStepLogin };
}

/** Step 1 - validates the account exists, is not locked/expired/email-blocked. */
export async function identify(identifier: string): Promise<IdentifiedUser> {
  const r = await request('api/auth/login/identify', { body: { identifier: identifier.trim() } });
  if (!r.loginToken) throw new ApiError('Unexpected response from the server.');
  return r as IdentifiedUser;
}

/** Step 2 (password) - sends the loginToken from step 1. */
export async function loginWithPassword(loginToken: string, password: string) {
  const r = await request('api/auth/login', { body: { loginToken, password } });
  return r as { token?: string; expiresIn?: number; nextStep?: string; message?: string };
}

export async function sendOtp(loginToken: string): Promise<{ message: string; cooldown: number }> {
  const r = await request('api/auth/login/send-otp', { body: { loginToken } });
  return { message: r.message ?? 'OTP sent to your registered email.', cooldown: Number(r.cooldown ?? 30) };
}

export async function verifyOtp(loginToken: string, otp: string) {
  const r = await request('api/auth/login/verify-otp', { body: { loginToken, otp } });
  return r as { token?: string; expiresIn?: number; nextStep?: string; message?: string };
}

/** nextStep values that cannot continue inside the warehouse app, as a message. */
export function blockedNextStepMessage(nextStep?: string): string | null {
  const why: Record<string, string> = {
    FORCE_PASSWORD_CHANGE: 'Your password expired (180-day rule). Change it on the website first.',
    SUBSCRIBE: 'This organisation has no active plan. Subscribe on the website first.',
    RENEW: 'Subscription expired. Renew on the website first.',
    ONBOARDING: 'Onboarding is incomplete. Finish it on the website first.',
  };
  return nextStep && nextStep !== 'DASHBOARD' ? (why[nextStep] ?? 'This account cannot sign in on the app yet.') : null;
}

export const getSession = () => request('api/auth/session') as Promise<{ Error: boolean } & Session>;

/** Slides the mobile session: fresh JWT + Redis TTL reset to the full window. */
export async function slideSession(): Promise<{ token: string; expiresIn: number } | null> {
  try {
    const r = await request('api/auth/login/refresh', { body: {} });
    return r?.token ? { token: r.token, expiresIn: Number(r.expiresIn ?? 0) } : null;
  } catch {
    return null; /* never blocks app open */
  }
}

/* -- Warehouse -- */

export type StockRow = {
  ProductUID: number;
  ItemName: string;
  CategoryName?: string;
  PartNumber?: string;
  AvailableQuantity?: number;
  LowStockAlertAt?: number;
  UnitName?: string;
  SellingPrice?: number;
  PurchasePrice?: number;
  ProductType?: string;
};

const ctx = (session: Session) => ({
  orgId: session.Org.OrgUID,
  userId: session.User.UserUID,
  branchId: session.Org.BranchUID || 1,
});

export async function getStats(session: Session) {
  const r = await request('api/inventory/getStats', { query: { orgId: session.Org.OrgUID } });
  return (r.Stats ?? {}) as Record<string, number>;
}

/* ── Dashboard (same widgets as the CI3 page) ── */

export type Kpis = {
  TodaySales: { total: number; count: number };
  TodayPurchases: { total: number; count: number };
  MonthlyComparison: { this_month: number; last_month: number };
  MonthlyPurchasesComparison: { this_month: number; last_month: number };
  TotalReceivable: { total?: number } & Record<string, unknown>;
  TotalPayable: { total?: number } & Record<string, unknown>;
};

export type RecentTx = {
  UniqueNumber: string; TransType: string; NetAmount: number | string;
  DocStatus: string; TransDate: string; ModuleUID: number | string; Name?: string;
};

const dashCtx = (s: Session) => ({ orgId: s.Org.OrgUID, branchId: s.Org.BranchUID || 1 });

export async function getKpis(session: Session): Promise<Kpis> {
  const r = await request('api/dashboard/getKpis', { query: dashCtx(session) });
  return r as unknown as Kpis;
}

export async function getPendingCounts(session: Session): Promise<Record<string, number>> {
  const r = await request('api/dashboard/getPendingCounts', { query: dashCtx(session) });
  return (r.PendingCounts ?? {}) as Record<string, number>;
}

export async function getRecentTransactions(session: Session): Promise<RecentTx[]> {
  const r = await request('api/dashboard/getRecentTransactions', { query: dashCtx(session) });
  return (r.RecentTransactions ?? []) as RecentTx[];
}

export async function getStockPage(session: Session, pageNo: number, filter: Record<string, unknown>, rowLimit = 25) {
  const r = await request(`api/inventory/getPageDetails/${pageNo}`, {
    query: { ...ctx(session), RowLimit: rowLimit, Filter: filter },
  });
  return {
    rows: (r.Data ?? []) as StockRow[],
    total: Number(r.TotalCount ?? 0),
    pageNo: Number(r.PageNo ?? pageNo),
  };
}

export async function getTimelinePage(session: Session, pageNo: number, filter: Record<string, unknown>, rowLimit = 25) {
  const r = await request(`api/inventory/timeline/getPageDetails/${pageNo}`, {
    query: { ...ctx(session), RowLimit: rowLimit, Filter: filter },
  });
  return {
    rows: (r.Data ?? []) as Array<Record<string, any>>,
    total: Number(r.TotalCount ?? 0),
    pageNo: Number(r.PageNo ?? pageNo),
  };
}

export async function getVariantStock(session: Session, productUID: number) {
  const r = await request('api/inventory/getVariantStock', { query: { orgId: session.Org.OrgUID, ProductUID: productUID } });
  return (r.Data ?? r.Variants ?? []) as Array<Record<string, any>>;
}

export async function getProductSerials(session: Session, productUID: number, pageNo = 1) {
  const r = await request(`api/inventory/serials/getPageDetails/${pageNo}`, {
    query: { ...ctx(session), RowLimit: 50, Filter: { ProductUID: productUID } },
  });
  return {
    rows: (r.Data ?? []) as Array<Record<string, any>>,
    total: Number(r.TotalCount ?? 0),
  };
}

export async function stockAdjust(
  session: Session,
  direction: 'IN' | 'OUT',
  body: { ProductUID: number; VariantUID?: number; Qty: number; Price?: number; PriceType?: string; AdjCategory?: string; RecordDate?: string; Notes?: string },
) {
  const r = await request(`api/inventory/${direction === 'IN' ? 'stockIn' : 'stockOut'}`, {
    body: { ...ctx(session), ...body },
  });
  return (r.Stats ?? {}) as Record<string, number>;
}
