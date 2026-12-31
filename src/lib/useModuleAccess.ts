/**
 * Single-source-of-truth Role Modules, Tabs & Actions access helpers.
 *
 * Reads directly from `session` (loaded once at login/boot from `GET api/auth/session`
 * via Redis-cached `RoleMenus`, `RoleSubMenus`, `RoleTabs`, `RoleActions`).
 * Falls back cleanly to per-module `getRoleTabs` / `getModuleActions` only when
 * `session` does not yet include those maps.
 */
import { useEffect, useState } from 'react';

import { Session, getRoleModuleActions, getRoleTabs } from '@/lib/api';

export const MOD_UID = {
  Customers: 2,
  Vendors: 3,
  Products: 4,
  Quotations: 101,
  SalesOrders: 102,
  Invoices: 103,
  PurchaseOrders: 104,
  Purchases: 105,
  SalesReturns: 106,
  CreditNotes: 107,
  PurchaseReturns: 108,
  Expenses: 110,
  DeliveryChallans: 112,
  ProForma: 113,
} as const;

type CachedAccess = {
  tabs: Record<string, number>;
  actions: Record<string, number>;
  hasTabRows: boolean;
  hasActionRows: boolean;
};

const _cache: Record<string, CachedAccess> = {};

export function clearModuleAccessCache() {
  for (const k of Object.keys(_cache)) delete _cache[k];
}

function normalize(val: string | null | undefined): string {
  return String(val ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Checks whether the logged-in user's role can view a module/route.
 * Accepts one or more ControllerName / UrlPath / SubMenuName hints (e.g. `['customers']`, `['invoices', 'sales']`).
 * When `session.RoleSubMenus` is empty/not populated yet, fails open (`true`) so screens never vanish unexpectedly.
 */
export function canViewModule(session: Session | null, keys: string | string[]): boolean {
  if (!session) return false;
  const subMenus = session.RoleSubMenus;
  if (!Array.isArray(subMenus) || subMenus.length === 0) return true;
  const needles = (Array.isArray(keys) ? keys : [keys]).map(normalize).filter(Boolean);
  if (needles.length === 0) return true;

  return subMenus.some((item) => {
    if (Number(item.CanView ?? 1) === 0) return false;
    const ctrl = normalize(item.ControllerName);
    const url = normalize(item.UrlPath);
    const name = normalize(item.SubMenuName);
    return needles.some(
      (n) =>
        ctrl === n
        || url === n
        || url.endsWith(n)
        || ctrl.includes(n)
        || url.includes(n)
        || name === n,
    );
  });
}

function readFromSession(session: Session | null, moduleUID: number): CachedAccess | null {
  if (!session) return null;
  const modKey = String(moduleUID);
  const rawTabs = session.RoleTabs?.[modKey];
  const rawActions = session.RoleActions?.[modKey];
  const hasTabsMap = !!session.RoleTabs && Object.keys(session.RoleTabs).length > 0;
  const hasActionsMap = !!session.RoleActions && Object.keys(session.RoleActions).length > 0;

  if (!hasTabsMap && !hasActionsMap) return null;

  const tabs: Record<string, number> = {};
  if (rawTabs && typeof rawTabs === 'object') {
    for (const [k, v] of Object.entries(rawTabs)) {
      tabs[k.toLowerCase()] = Number(v ?? 0);
    }
  }

  const actions: Record<string, number> = {};
  if (Array.isArray(rawActions)) {
    for (const entry of rawActions) {
      const code = String(entry?.code ?? '').trim().toLowerCase();
      if (code) actions[code] = Number(entry?.enabled ?? 0);
    }
  }

  return {
    tabs,
    actions,
    hasTabRows: Object.keys(tabs).length > 0,
    hasActionRows: Object.keys(actions).length > 0,
  };
}

export function useModuleAccess(session: Session | null, moduleUID: number) {
  const fromSession = readFromSession(session, moduleUID);
  const key = session ? `${session.Org.OrgUID}:${session.User.RoleUID}:${moduleUID}` : '';
  const [fallbackState, setFallbackState] = useState<CachedAccess | null>(() => (key && _cache[key] ? _cache[key] : null));
  const [ready, setReady] = useState<boolean>(() => !!fromSession || !!(key && _cache[key]));

  useEffect(() => {
    if (!session || !key) return;
    if (fromSession) {
      setReady(true);
      return;
    }
    if (_cache[key]) {
      setFallbackState(_cache[key]);
      setReady(true);
      return;
    }
    let alive = true;
    Promise.all([
      getRoleTabs(session, moduleUID).catch(() => ({})),
      getRoleModuleActions(session, moduleUID).catch(() => ({})),
    ]).then(([tabs, actions]) => {
      const entry: CachedAccess = {
        tabs,
        actions,
        hasTabRows: Object.keys(tabs).length > 0,
        hasActionRows: Object.keys(actions).length > 0,
      };
      _cache[key] = entry;
      if (alive) {
        setFallbackState(entry);
        setReady(true);
      }
    });
    return () => { alive = false; };
  }, [session, key, moduleUID, !!fromSession]);

  const active = fromSession ?? fallbackState;

  /** Check whether a named tab (`all`, `groups`, etc.) is visible for this role & plan. */
  const canTab = (tabKey: string): boolean => {
    if (!active || !active.hasTabRows) return tabKey.toLowerCase() === 'all';
    return (active.tabs[tabKey.toLowerCase()] ?? 0) === 1;
  };

  /** Check whether a module action (`create`, `edit`, `delete`, `export`, `clone`, etc.) is enabled. */
  const canAction = (actionCode: string): boolean => {
    if (!active || !active.hasActionRows) return true;
    return (active.actions[actionCode.toLowerCase()] ?? 1) !== 0;
  };

  return { ready, canTab, canAction, tabs: active?.tabs ?? {}, actions: active?.actions ?? {} };
}
