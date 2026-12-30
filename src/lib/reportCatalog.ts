/**
 * Single source of truth for ALL 32 CI3 ERP Reports.
 *
 * Dedicated rich screens exist for: daybook, ledger, gstr, cashbank, pnl.
 * The remaining 27 CI3 reports render dynamically through `/modules/reports/[slug].tsx`.
 */
import { lux } from '@/lib/appTheme';

export type ReportMode = 'range' | 'month' | 'asof' | 'year' | 'none';

export type ReportDef = {
  slug: string;
  title: string;
  shortTitle: string;
  sub: string;
  group: string;
  icon: string;
  bg: string;
  fg: string;
  /** Override route for dedicated custom screens. */
  route?: string;
  /** Backend endpoint under `api/reports/` (for generic viewer). */
  endpoint?: string;
  mode?: ReportMode;
  /** Primary row keys for automatic smart card formatting. */
  titleKeys?: string[];
  subKeys?: string[];
  amountKeys?: string[];
  badgeKeys?: string[];
  /** Optional nested array field when response is an object (e.g. gstr1 -> b2b). */
  listField?: string;
  /** When true, hide `Total` sum for count/percentage tables. */
  hideTotal?: boolean;
};

export const REPORT_CATALOG: ReportDef[] = [
  // ── 1. Sales & Purchases ──
  {
    slug: 'sales-summary', title: 'Sales Summary', shortTitle: 'Sales\nSummary', sub: 'Invoices & returns by period',
    group: 'Sales & Purchases', icon: 'trending-up-outline', bg: lux.sageTint, fg: lux.emeraldDeep,
    endpoint: 'getSalesSummaryData', mode: 'range',
    titleKeys: ['Period'], subKeys: ['TxCount', 'TaxAmt'], amountKeys: ['NetAmt'],
  },
  {
    slug: 'purchase-summary', title: 'Purchase Summary', shortTitle: 'Purchase\nSummary', sub: 'Bills & returns by period',
    group: 'Sales & Purchases', icon: 'cart-outline', bg: lux.violetTint, fg: lux.violet,
    endpoint: 'getPurchaseSummaryData', mode: 'range',
    titleKeys: ['Period'], subKeys: ['TxCount', 'TaxAmt'], amountKeys: ['NetAmt'],
  },
  {
    slug: 'monthly-summary', title: 'Monthly Summary', shortTitle: 'Monthly\nSummary', sub: 'Full year monthly breakdown',
    group: 'Sales & Purchases', icon: 'calendar-outline', bg: lux.slateTint, fg: lux.slate,
    endpoint: 'getMonthlySummaryData', mode: 'year',
    titleKeys: ['Period'], subKeys: ['TxCount', 'ModuleUID'], amountKeys: ['NetAmt'],
  },
  {
    slug: 'payment-received', title: 'Payment Received', shortTitle: 'Payments\nIn', sub: 'Customer receipts list',
    group: 'Sales & Purchases', icon: 'arrow-down-circle-outline', bg: lux.sageTint, fg: lux.emerald,
    endpoint: 'getPaymentReceivedData', mode: 'range',
    titleKeys: ['PartyName', 'CustomerName'], subKeys: ['PaymentDate', 'PaymentTypeName', 'UniqueNumber'], amountKeys: ['Amount'],
  },
  {
    slug: 'payment-made', title: 'Payment Made', shortTitle: 'Payments\nOut', sub: 'Vendor payouts list',
    group: 'Sales & Purchases', icon: 'arrow-up-circle-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getPaymentMadeData', mode: 'range',
    titleKeys: ['PartyName', 'VendorName'], subKeys: ['PaymentDate', 'PaymentTypeName', 'UniqueNumber'], amountKeys: ['Amount'],
  },

  // ── 2. Registers ──
  {
    slug: 'sales-register', title: 'Sales Register', shortTitle: 'Sales\nRegister', sub: 'Every invoice with tax breakup',
    group: 'Registers', icon: 'receipt-outline', bg: lux.sageTint, fg: lux.emeraldDeep,
    endpoint: 'getSalesRegisterData', mode: 'range',
    titleKeys: ['PartyName'], subKeys: ['DocNo', 'TransDate'], amountKeys: ['NetAmount'], badgeKeys: ['DocStatus'],
  },
  {
    slug: 'purchase-register', title: 'Purchase Register', shortTitle: 'Purchase\nRegister', sub: 'Every purchase bill with GST',
    group: 'Registers', icon: 'reader-outline', bg: lux.violetTint, fg: lux.violet,
    endpoint: 'getPurchaseRegisterData', mode: 'range',
    titleKeys: ['PartyName'], subKeys: ['DocNo', 'TransDate'], amountKeys: ['NetAmount'], badgeKeys: ['DocStatus'],
  },
  {
    slug: 'sales-return-register', title: 'Sales Return Register', shortTitle: 'Sales Ret.\nRegister', sub: 'Credit notes & returns',
    group: 'Registers', icon: 'return-down-back-outline', bg: lux.tealTint, fg: lux.teal,
    endpoint: 'getSalesReturnRegisterData', mode: 'range',
    titleKeys: ['PartyName'], subKeys: ['DocNo', 'TransDate'], amountKeys: ['NetAmount'], badgeKeys: ['DocStatus'],
  },
  {
    slug: 'purchase-return-register', title: 'Purchase Return Register', shortTitle: 'Pur. Ret.\nRegister', sub: 'Debit notes & returns',
    group: 'Registers', icon: 'return-up-back-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getPurchaseReturnRegisterData', mode: 'range',
    titleKeys: ['PartyName'], subKeys: ['DocNo', 'TransDate'], amountKeys: ['NetAmount'], badgeKeys: ['DocStatus'],
  },
  {
    slug: 'delivery-challan-register', title: 'Delivery Challan Register', shortTitle: 'Challan\nRegister', sub: 'Dispatched challans log',
    group: 'Registers', icon: 'car-outline', bg: lux.amberTint, fg: lux.amber,
    endpoint: 'getDeliveryChallanRegisterData', mode: 'range',
    titleKeys: ['PartyName'], subKeys: ['DocNo', 'TransDate'], amountKeys: ['NetAmount'], badgeKeys: ['DocStatus'],
  },
  {
    slug: 'expense-register', title: 'Expense Register', shortTitle: 'Expense\nRegister', sub: 'All business expenses & tax',
    group: 'Registers', icon: 'wallet-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getExpenseRegisterData', mode: 'range',
    titleKeys: ['CategoryName', 'VendorName'], subKeys: ['DocNo', 'TransDate'], amountKeys: ['NetAmount'], badgeKeys: ['DocStatus'],
  },

  // ── 3. GST & Tax ──
  {
    slug: 'gstr', title: 'GSTR-3B Summary', shortTitle: 'GSTR-3B', sub: 'Outward tax, ITC & net liability',
    group: 'GST & Tax', icon: 'shield-checkmark-outline', bg: lux.slateTint, fg: lux.slate,
    route: '/modules/reports/gstr',
  },
  {
    slug: 'gstr-1', title: 'GSTR-1 (B2B)', shortTitle: 'GSTR-1', sub: 'Outward supplies to GSTIN buyers',
    group: 'GST & Tax', icon: 'document-text-outline', bg: lux.sageTint, fg: lux.emerald,
    endpoint: 'getGstr1Data', mode: 'month', listField: 'b2b',
    titleKeys: ['RecipientName', 'CustomerName'], subKeys: ['InvNo', 'DocNo', 'RecipientGSTIN', 'TransDate'], amountKeys: ['NetAmount'],
  },
  {
    slug: 'gstr-2b', title: 'GSTR-2B', shortTitle: 'GSTR-2B', sub: 'Purchase ITC from GSTIN vendors',
    group: 'GST & Tax', icon: 'layers-outline', bg: lux.violetTint, fg: lux.violet,
    endpoint: 'getGstr2bData', mode: 'month',
    titleKeys: ['SupplierName', 'VendorName'], subKeys: ['BillNo', 'SupplierGSTIN', 'TransDate'], amountKeys: ['NetAmount'],
  },
  {
    slug: 'gstr-7', title: 'GSTR-7 (TDS)', shortTitle: 'GSTR-7', sub: 'TDS deducted on expenses',
    group: 'GST & Tax', icon: 'clipboard-outline', bg: lux.amberTint, fg: lux.amber,
    endpoint: 'getGstr7Data', mode: 'range',
    titleKeys: ['VendorName'], subKeys: ['DocNo', 'TdsSection', 'TransDate'], amountKeys: ['TdsAmount', 'NetAmount'],
  },
  {
    slug: 'hsn-summary', title: 'HSN Summary', shortTitle: 'HSN\nSummary', sub: 'Taxable & GST grouped by HSN',
    group: 'GST & Tax', icon: 'barcode-outline', bg: lux.tealTint, fg: lux.teal,
    endpoint: 'getHsnData', mode: 'range',
    titleKeys: ['HsnCode'], subKeys: ['UOM', 'TaxRate', 'TotalQty'], amountKeys: ['TaxableValue', 'TaxAmount'],
  },
  {
    slug: 'tds-receivable', title: 'TDS Receivable', shortTitle: 'TDS\nReceivable', sub: 'High-value sales (>= ₹30k)',
    group: 'GST & Tax', icon: 'arrow-down-outline', bg: lux.sageTint, fg: lux.emeraldDeep,
    endpoint: 'getTdsReceivableData', mode: 'range',
    titleKeys: ['CustomerName'], subKeys: ['InvNo', 'CustomerGSTIN', 'TransDate'], amountKeys: ['NetAmount'],
  },
  {
    slug: 'tds-payable', title: 'TDS Payable', shortTitle: 'TDS\nPayable', sub: 'TDS liability on expenses',
    group: 'GST & Tax', icon: 'arrow-up-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getTdsPayableData', mode: 'range',
    titleKeys: ['VendorName'], subKeys: ['DocNo', 'TdsSection', 'TransDate'], amountKeys: ['TdsAmount'],
  },

  // ── 4. Accounts ──
  {
    slug: 'daybook', title: 'Day Book', shortTitle: 'Day Book', sub: 'Daily bills, receipts & payments',
    group: 'Accounts', icon: 'book-outline', bg: lux.amberTint, fg: lux.amber,
    route: '/modules/reports/daybook',
  },
  {
    slug: 'pnl', title: 'Profit & Loss', shortTitle: 'P & L', sub: 'Income vs expenses summary',
    group: 'Accounts', icon: 'analytics-outline', bg: lux.sageTint, fg: lux.emeraldDeep,
    route: '/modules/reports/pnl',
  },
  {
    slug: 'balance-sheet', title: 'Balance Sheet', shortTitle: 'Balance\nSheet', sub: 'Assets, liabilities & equity',
    group: 'Accounts', icon: 'scale-outline', bg: lux.slateTint, fg: lux.slate,
    endpoint: 'getBalanceSheetData', mode: 'asof',
    titleKeys: ['LedgerName', 'Name'], subKeys: ['AccountType', 'GroupName'], amountKeys: ['TotalDebit', 'TotalCredit', 'OpeningBalance'],
  },
  {
    slug: 'trial-balance', title: 'Trial Balance', shortTitle: 'Trial\nBalance', sub: 'All ledger debits & credits',
    group: 'Accounts', icon: 'git-compare-outline', bg: lux.tealTint, fg: lux.teal,
    endpoint: 'getTrialBalanceData', mode: 'range',
    titleKeys: ['LedgerName', 'Name'], subKeys: ['AccountType', 'GroupName'], amountKeys: ['PeriodDebit', 'PeriodCredit'],
  },
  {
    slug: 'cashbank', title: 'Cash & Bank', shortTitle: 'Cash &\nBank', sub: 'Account-wise deposits & payouts',
    group: 'Accounts', icon: 'business-outline', bg: lux.violetTint, fg: lux.violet,
    route: '/modules/reports/cashbank',
  },

  // ── 5. Party Reports ──
  {
    slug: 'ledger', title: 'Party Ledger', shortTitle: 'Party\nLedger', sub: 'Customer & supplier statements',
    group: 'Party Reports', icon: 'journal-outline', bg: lux.tealTint, fg: lux.teal,
    route: '/modules/reports/ledger',
  },
  {
    slug: 'customer-outstanding', title: 'Customer Outstanding', shortTitle: 'Cust.\nDue', sub: 'Open receivable balances',
    group: 'Party Reports', icon: 'people-outline', bg: lux.amberTint, fg: lux.amber,
    endpoint: 'getCustomerOutstandingData', mode: 'none',
    titleKeys: ['CustomerName'], subKeys: ['Area', 'MobileNumber', 'InvoiceCount'], amountKeys: ['TotalOutstanding'],
  },
  {
    slug: 'supplier-outstanding', title: 'Supplier Outstanding', shortTitle: 'Vendor\nDue', sub: 'Open payable balances',
    group: 'Party Reports', icon: 'storefront-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getSupplierOutstandingData', mode: 'none',
    titleKeys: ['VendorName'], subKeys: ['Area', 'MobileNumber', 'BillCount'], amountKeys: ['TotalOutstanding'],
  },
  {
    slug: 'customer-ageing', title: 'Customer Ageing', shortTitle: 'Cust.\nAgeing', sub: '0-30, 31-60, 61-90 & 120+ days',
    group: 'Party Reports', icon: 'time-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getCustomerAgeingData', mode: 'none',
    titleKeys: ['CustomerName'], subKeys: ['Area', 'MobileNumber'], amountKeys: ['TotalOutstanding'],
  },

  // ── 6. Item-wise Lines ──
  {
    slug: 'invoice-itemwise', title: 'Invoice Item-wise', shortTitle: 'Inv. Items', sub: 'Line-by-line invoice items',
    group: 'Item-wise Lines', icon: 'list-outline', bg: lux.sageTint, fg: lux.emerald,
    endpoint: 'getInvoiceItemwiseData', mode: 'range',
    titleKeys: ['ItemName'], subKeys: ['DocNo', 'PartyName', 'Quantity'], amountKeys: ['NetAmount'],
  },
  {
    slug: 'purchase-itemwise', title: 'Purchase Item-wise', shortTitle: 'Pur. Items', sub: 'Line-by-line purchase items',
    group: 'Item-wise Lines', icon: 'list-circle-outline', bg: lux.violetTint, fg: lux.violet,
    endpoint: 'getPurchaseItemwiseData', mode: 'range',
    titleKeys: ['ItemName'], subKeys: ['DocNo', 'PartyName', 'Quantity'], amountKeys: ['NetAmount'],
  },
  {
    slug: 'sales-return-itemwise', title: 'Sales Return Items', shortTitle: 'SR Items', sub: 'Returned customer item lines',
    group: 'Item-wise Lines', icon: 'return-down-back-outline', bg: lux.tealTint, fg: lux.teal,
    endpoint: 'getSalesReturnItemwiseData', mode: 'range',
    titleKeys: ['ItemName'], subKeys: ['DocNo', 'PartyName', 'Quantity'], amountKeys: ['NetAmount'],
  },
  {
    slug: 'purchase-return-itemwise', title: 'Purchase Return Items', shortTitle: 'PR Items', sub: 'Returned vendor item lines',
    group: 'Item-wise Lines', icon: 'return-up-back-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getPurchaseReturnItemwiseData', mode: 'range',
    titleKeys: ['ItemName'], subKeys: ['DocNo', 'PartyName', 'Quantity'], amountKeys: ['NetAmount'],
  },

  // ── 7. Stock & Items ──
  {
    slug: 'item-wise-sales', title: 'Item-wise Sales', shortTitle: 'Top Items\nSold', sub: 'Qty & revenue per product',
    group: 'Stock & Items', icon: 'stats-chart-outline', bg: lux.sageTint, fg: lux.emeraldDeep,
    endpoint: 'getItemWiseSalesData', mode: 'range',
    titleKeys: ['ItemName'], subKeys: ['CategoryName', 'TotalQty', 'InvoiceCount'], amountKeys: ['TotalValue'],
  },
  {
    slug: 'item-wise-purchase', title: 'Item-wise Purchase', shortTitle: 'Items\nBought', sub: 'Qty & spend per product',
    group: 'Stock & Items', icon: 'bag-outline', bg: lux.violetTint, fg: lux.violet,
    endpoint: 'getItemWisePurchaseData', mode: 'range',
    titleKeys: ['ItemName'], subKeys: ['CategoryName', 'TotalQty', 'BillCount'], amountKeys: ['TotalCost'],
  },
  {
    slug: 'brand-wise-sales', title: 'Brand-wise Sales', shortTitle: 'Brand\nSales', sub: 'Performance by brand',
    group: 'Stock & Items', icon: 'ribbon-outline', bg: lux.amberTint, fg: lux.amber,
    endpoint: 'getBrandWiseSalesData', mode: 'range',
    titleKeys: ['BrandName'], subKeys: ['ProductCount', 'TotalQty'], amountKeys: ['TotalValue'],
  },
  {
    slug: 'low-stock-alert', title: 'Low Stock Alert', shortTitle: 'Low Stock\nAlert', sub: 'Items below reorder level',
    group: 'Stock & Items', icon: 'alert-circle-outline', bg: lux.redTint, fg: lux.red,
    endpoint: 'getLowStockAlertData', mode: 'none',
    titleKeys: ['ItemName'], subKeys: ['AvailableQty', 'LowStockAlertAt'], amountKeys: ['ShortfallQty'], hideTotal: true,
  },
  {
    slug: 'stock-summary', title: 'Stock Summary', shortTitle: 'Stock\nSummary', sub: 'Valuation of stocked products',
    group: 'Stock & Items', icon: 'cube-outline', bg: lux.sageTint, fg: lux.emerald,
    endpoint: 'getStockSummaryData', mode: 'none',
    titleKeys: ['ItemName'], subKeys: ['AvailableQty', 'CategoryName'], amountKeys: ['StockValue'],
  },
  {
    slug: 'variant-stock', title: 'Variant Stock', shortTitle: 'Variant\nStock', sub: 'Size & brand stock valuation',
    group: 'Stock & Items', icon: 'grid-outline', bg: lux.slateTint, fg: lux.slate,
    endpoint: 'getVariantStockData', mode: 'none',
    titleKeys: ['ItemName'], subKeys: ['BrandName', 'SizeName', 'StockQty'], amountKeys: ['StockValue'],
  },
];

export const REPORT_BY_SLUG: Record<string, ReportDef> = Object.fromEntries(
  REPORT_CATALOG.map((r) => [r.slug, r]),
);

export const TOP_8_REPORT_SLUGS = [
  'daybook',
  'ledger',
  'sales-summary',
  'gstr',
  'pnl',
  'balance-sheet',
  'trial-balance',
  'customer-ageing',
];

export const REPORT_GROUPS = [
  'Sales & Purchases',
  'Registers',
  'GST & Tax',
  'Accounts',
  'Party Reports',
  'Item-wise Lines',
  'Stock & Items',
];
