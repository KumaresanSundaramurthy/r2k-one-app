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
  User: { UserUID: number; RoleUID: number; UserName: string; FullName: string; EmailAddress: string; RoleName: string };
  Org: { OrgUID: number; OrgName: string; OrgToken: string; BranchUID: number; BranchName: string };
  Subscription: { PlanName: string; Status: string; EndDate: string } | null;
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

/* -- Transactions (Invoices, Purchase, Delivery Challan, Sales Return …) -- */

export type TransRow = {
  TransUID: number;
  UniqueNumber: string;
  /** COALESCE(CustomerName, VendorName) returned as PartyName by the API */
  PartyName?: string;
  NetAmount: number;
  PaidAmount?: number;
  /** Ts.DocStatus aliased as Status by the API */
  Status: string;
  TransDate: string;
};

export type TransFilter = {
  DateFrom?: string;
  DateTo?: string;
  Name?: string;
  Status?: string;
  [k: string]: unknown;
};

/**
 * Fetches a paginated list from any transaction module.
 * @param session - active session
 * @param moduleUID - 103 Invoice, 105 Purchase, 106 Sales Return, 112 Delivery Challan, 114 Expense
 * @param pageNo - 1-based page number
 * @param filter - TransFilter fields (DateFrom/DateTo in YYYY-MM-DD)
 * @param rowLimit - rows per page (default 25)
 * @returns rows, total, pageNo, rowLimit
 */
export async function getTransPage(
  session: Session,
  moduleUID: number,
  pageNo: number,
  filter: TransFilter,
  rowLimit = 25,
) {
  const r = await request(`api/transactions/getPageDetails/${moduleUID}/${pageNo}`, {
    query: { ...ctx(session), RowLimit: rowLimit, Filter: filter },
  });
  return {
    rows: (r.Data ?? []) as TransRow[],
    total: Number(r.TotalCount ?? 0),
    pageNo: Number(r.PageNo ?? pageNo),
    rowLimit: Number(r.RowLimit ?? rowLimit),
  };
}

export type ExpenseRow = {
  ExpenseUID: number;
  ExpenseNumber: string;
  ExpenseDate: string;
  NetAmount: number;
  CategoryName?: string;
  Notes?: string;
  DocStatus: string;
};

/**
 * Fetches a paginated expense list.
 * @param session - active session
 * @param pageNo - 1-based page number
 * @param filter - TransFilter fields (DateFrom/DateTo in YYYY-MM-DD, Name matches number/category/notes)
 * @param rowLimit - rows per page (default 25)
 * @returns rows, total, pageNo, rowLimit
 */
export async function getExpensePage(session: Session, pageNo: number, filter: TransFilter, rowLimit = 25) {
  const r = await request(`api/expenses/getPageDetails/${pageNo}`, {
    query: { ...ctx(session), RowLimit: rowLimit, Filter: filter },
  });
  return {
    rows: (r.Data ?? []) as ExpenseRow[],
    total: Number(r.TotalCount ?? 0),
    pageNo: Number(r.PageNo ?? pageNo),
    rowLimit: Number(r.RowLimit ?? rowLimit),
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

/* ── Invoices (module 103) ── */

export type InvoiceRow = {
  TransUID: number | string;
  TransToken?: string;
  PartyUID?: number | string;
  UniqueNumber?: string | null;
  TransNumber?: number | string;
  TransDate: string;
  Status: string;
  NetAmount: number | string;
  PaidAmount?: number | string;
  PartyName?: string | null;
  PartyArea?: string | null;
  MobileNumber?: string | null;
  ValidityDate?: string | null;
  PaymentCount?: number | string;
  PaymentModes?: string | null;
  PayBankName?: string | null;
  DocType?: string | null;
  AttachmentCount?: number | string;
};

export type InvoiceFilter = {
  Name?: string;
  Status?: string;
  DateFrom?: string;
  DateTo?: string;
  PaymentStatus?: string;
  PaymentMode?: string;
  PartyUID?: number | string;
  SortBy?: string;
  SortDir?: string;
};

export type InvoiceSummaryStat = { count: number; amount: number };

export type InvoicePaymentType = {
  PaymentTypeUID: number | string;
  Name: string;
  Code?: string;
  IsCash?: number | string;
};

export type InvoiceBankAccount = {
  BankAccountUID: number | string;
  AccountName?: string | null;
  BankName?: string | null;
  AccountNumber?: string | null;
  IFSC?: string | null;
  BranchName?: string | null;
  UPIId?: string | null;
  IsDefault?: number | string;
  IsCash?: number | string;
};

export type InvoicePageData = {
  RowLimit?: number;
  SavedDateRange?: string;
  SavedDateLabel?: string;
  SavedDateFrom?: string;
  SavedDateTo?: string;
  InitTab?: string;
  InitSearch?: string;
  InitFilter?: InvoiceFilter;
  SummaryStats?: Record<string, InvoiceSummaryStat>;
  PaymentTypes?: InvoicePaymentType[];
  BankAccounts?: InvoiceBankAccount[];
};

export type InvoicePrefix = {
  PrefixUID: number | string;
  Name: string;
  IncludeFiscalYear?: number | string;
  FiscalYearFormat?: string;
  IncludeShortName?: number | string;
  ShortName?: string;
  Separator?: string;
  NumberPadding?: number | string;
  IsDefault?: number | string;
};

export type InvoiceTax = {
  TaxDetailsUID: number | string;
  TaxName?: string;
  Percentage: number | string;
  CGST?: number | string;
  SGST?: number | string;
  IGST?: number | string;
};

export type InvoiceAddress = {
  Line1?: string | null;
  Line2?: string | null;
  Pincode?: string | null;
  City?: string | null;
  State?: string | null;
  StateText?: string | null;
};

export type InvoiceCustomer = {
  id: number;
  text?: string;
  name: string;
  area?: string;
  gstin?: string;
  mobile?: string;
  balance?: number;
  balanceType?: string;
  address?: InvoiceAddress;
};

export type InvoiceProduct = {
  id: number;
  text?: string;
  itemName: string;
  productType?: string;
  unitPrice: number;
  taxAmount?: number;
  sellingPrice: number;
  purchasePrice?: number;
  mrp?: number;
  purchasePriceIsIncl?: boolean;
  availableQuantity?: number;
  hsnCode?: string | null;
  categoryUID?: number | null;
  categoryName?: string;
  partNumber?: string;
  taxPercent: number;
  cgstPercent: number;
  sgstPercent: number;
  igstPercent: number;
  discount?: number;
  discountType?: string;
  primaryUnit?: string;
  description?: string;
  isComboItem?: number;
  comboItemCount?: number;
  IsBrandApplicable?: number;
};

export type InvoiceFormData = {
  PrefixData?: InvoicePrefix[];
  NextNumberMap?: Record<string, number>;
  DispatchAddresses?: Array<Record<string, any>>;
  DispatchAddress?: Record<string, any> | null;
  TaxList?: InvoiceTax[];
  PaymentTypes?: InvoicePaymentType[];
  BankAccounts?: InvoiceBankAccount[];
  InvoiceDueDays?: number;
  DefaultDueDays?: number;
  DefaultDueDate?: string;
  IsEditMode?: boolean;
  InvData?: Record<string, any>;
  InvItems?: Array<Record<string, any>>;
  CustAddr?: Record<string, any> | null;
  InvAttachments?: Array<Record<string, any>>;
  TransactionCharges?: Array<Record<string, any>>;
  HasSalesReturns?: boolean;
};

/** List screen bootstrap: saved date range, initial tab/filter, stats, payment types and banks. */
export async function getInvoicePageData(session: Session, opts: { tab?: string; search?: string } = {}): Promise<InvoicePageData> {
  const r = await request('api/invoices/getPageData', {
    query: { ...ctx(session), tab: opts.tab, search: opts.search },
  });
  return r as unknown as InvoicePageData;
}

/** One page of invoices. ShowStats asks the API for the status summary even when the org hides stats. */
export async function getInvoicePage(session: Session, pageNo: number, filter: InvoiceFilter, rowLimit = 25) {
  const r = await request(`api/transactions/getPageDetails/103/${pageNo}`, {
    query: { ...ctx(session), RowLimit: rowLimit, ShowStats: 1, Filter: filter },
  });
  return {
    rows: (r.Data ?? []) as InvoiceRow[],
    total: Number(r.TotalCount ?? 0),
    pageNo: Number(r.PageNo ?? pageNo),
    rowLimit: Number(r.RowLimit ?? rowLimit),
    summaryStats: (r.SummaryStats ?? {}) as Record<string, InvoiceSummaryStat>,
  };
}

/** New or edit invoice form data (prefixes, taxes, payment types, banks, the invoice and its lines). */
export async function getInvoiceFormData(session: Session, transUID = 0): Promise<InvoiceFormData> {
  const r = await request('api/invoices/getFormData', {
    query: { ...ctx(session), TransUID: transUID },
  });
  return r as unknown as InvoiceFormData;
}

/** Customer picker (name/area/mobile/GSTIN search). Adds gstin + address when present. */
export async function searchInvoiceCustomers(session: Session, term: string): Promise<InvoiceCustomer[]> {
  const r = await request('api/transactions/searchCustomers', {
    query: { orgId: session.Org.OrgUID, term: term.trim() },
  });
  const lists = (r.Lists ?? []) as Array<Record<string, any>>;
  return lists.map((c) => ({
    id: Number(c.id ?? 0),
    text: c.text,
    name: String(c.name ?? c.text ?? 'Customer'),
    area: c.area ?? '',
    gstin: String(c.gstin ?? ''),
    balance: Number(c.balance ?? 0),
    balanceType: c.balanceType,
    address: c.address,
  }));
}

/** Product picker for invoice lines (price is tax-exclusive unitPrice / tax-inclusive sellingPrice). */
export async function searchInvoiceProducts(session: Session, term: string, categoryUID = 0): Promise<InvoiceProduct[]> {
  const r = await request('api/transactions/searchTransProducts', {
    query: { orgId: session.Org.OrgUID, term: term.trim(), categuid: categoryUID },
  });
  return ((r.Lists ?? []) as InvoiceProduct[]).map((p) => ({
    ...p,
    id: Number(p.id),
    unitPrice: Number(p.unitPrice ?? 0),
    sellingPrice: Number(p.sellingPrice ?? 0),
    taxPercent: Number(p.taxPercent ?? 0),
    cgstPercent: Number(p.cgstPercent ?? 0),
    sgstPercent: Number(p.sgstPercent ?? 0),
    igstPercent: Number(p.igstPercent ?? 0),
  }));
}

/** Create (addInvoice) or update (updateInvoice). Returns the saved invoice uid. */
export async function saveInvoice(session: Session, payload: Record<string, unknown>, transUID?: number) {
  const path = transUID && transUID > 0 ? 'api/invoices/updateInvoice' : 'api/invoices/addInvoice';
  const r = await request(path, {
    body: { ...ctx(session), ...(transUID && transUID > 0 ? { TransUID: transUID } : {}), ...payload },
  });
  return {
    transUID: Number(r.TransUID ?? transUID ?? 0),
    token: String(r.Token ?? ''),
    message: String(r.Message ?? ''),
  };
}

export async function recordInvoicePayment(
  session: Session,
  body: {
    TransUID: number;
    PaymentTypeUID: number;
    Amount: number;
    PaymentDate?: string;
    BankAccountUID?: number | null;
    ReferenceNo?: string;
    Notes?: string;
  },
) {
  return request('api/invoices/recordInvoicePayment', { body: { ...ctx(session), ...body } });
}

export async function updateInvoiceStatus(
  session: Session,
  body: { TransUID: number; Status: string; CancelReason?: string; CancelPaymentAction?: string },
) {
  return request('api/invoices/updateInvoiceStatus', { body: { ...ctx(session), ...body } });
}

export async function deleteInvoice(
  session: Session,
  body: { TransUID: number; CancelPaymentAction?: string },
) {
  return request('api/invoices/deleteInvoice', { body: { ...ctx(session), ...body } });
}
