export type Locale = "es" | "en" | "ht";

export type TradeType = "BUY" | "SELL";

export type OrderStatus =
  | "PENDING"
  | "TRADING"
  | "BUYER_PAYED"
  | "DISTRIBUTING"
  | "COMPLETED"
  | "IN_APPEAL"
  | "CANCELLED"
  | "CANCELLED_BY_SYSTEM";

export type OrderSource = "BINANCE_API" | "MANUAL";

export type ExchangeRateSource =
  | "NATIVE_HTG"
  | "MANUAL"
  | "BINANCE_IMPLIED"
  | "BANK"
  | "SYSTEM";

export type AccountType =
  | "CASH_HTG"
  | "BANK_HTG"
  | "USDT_INVENTORY"
  | "PENDING_SETTLEMENT"
  | "FEE_EXPENSE"
  | "PROFIT_LOSS"
  | "EQUITY_OPENING";

export type LedgerTransactionType =
  | "OPENING_BALANCE"
  | "P2P_BUY"
  | "P2P_SELL"
  | "BANK_DEPOSIT"
  | "BANK_WITHDRAWAL"
  | "EXPENSE"
  | "FX_ADJUSTMENT"
  | "MANUAL_ADJUSTMENT"
  | "RECONCILIATION";

export type ExpenseCategory =
  | "BANK_FEE"
  | "BINANCE_FEE"
  | "TRANSFER_FEE"
  | "INTERNET_TELECOM"
  | "TRANSPORT"
  | "EXCHANGE_SPREAD"
  | "SOFTWARE"
  | "OTHER";

export type SyncStatus = "RUNNING" | "SUCCESS" | "PARTIAL" | "FAILED";
export type ConnectionStatus = "CONNECTED" | "DISCONNECTED" | "ERROR" | "SYNCING";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  locale: Locale;
  base_currency: string;
  sync_interval_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface BinanceConnectionSafe {
  id: string;
  user_id: string;
  label: string;
  api_key_fingerprint: string;
  permissions_verified: boolean;
  is_read_only: boolean;
  status: ConnectionStatus;
  last_sync_at: string | null;
  next_sync_at: string | null;
  last_error_code: string | null;
  last_error_message: string | null;
  sync_cursor_timestamp: number | null;
  created_at: string;
  updated_at: string;
}

export interface CapitalAccount {
  id: string;
  user_id: string;
  code: string;
  name: string;
  account_type: AccountType;
  currency: string;
  institution_name: string | null;
  account_number_masked: string | null;
  is_active: boolean;
  is_system: boolean;
  current_balance: string;
  created_at: string;
  updated_at: string;
}

export interface P2POrder {
  id: string;
  user_id: string;
  binance_connection_id: string | null;
  order_number: string;
  adv_no: string | null;
  source: OrderSource;
  trade_type: TradeType;
  asset: string;
  original_fiat: string;
  original_fiat_symbol: string | null;
  asset_amount: string;
  original_total_price: string;
  original_unit_price: string;
  commission_asset_amount: string;
  commission_fiat_htg: string;
  exchange_rate_to_htg: string;
  exchange_rate_source: ExchangeRateSource;
  total_price_htg: string;
  unit_price_htg: string;
  cost_basis_htg: string | null;
  realized_profit_htg: string | null;
  order_status: OrderStatus;
  counterparty_nickname: string | null;
  payment_method_name: string | null;
  binance_create_time: number | null;
  order_created_at: string;
  order_completed_at: string | null;
  reconciled: boolean;
  reconciled_at: string | null;
  ledger_posted: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LedgerTransaction {
  id: string;
  user_id: string;
  transaction_type: LedgerTransactionType;
  reference_type: string | null;
  reference_id: string | null;
  description: string;
  transaction_date: string;
  total_debit_htg: string;
  total_credit_htg: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  user_id: string;
  ledger_transaction_id: string;
  account_id: string;
  entry_side: "DEBIT" | "CREDIT";
  amount_htg: string;
  asset_quantity: string | null;
  asset_code: string | null;
  description: string | null;
  created_at: string;
  capital_accounts?: Pick<CapitalAccount, "code" | "name" | "account_type" | "currency">;
}

export interface Expense {
  id: string;
  user_id: string;
  category: ExpenseCategory;
  description: string;
  amount_original: string;
  currency: string;
  exchange_rate_to_htg: string;
  amount_htg: string;
  paid_from_account_id: string | null;
  expense_date: string;
  ledger_transaction_id: string | null;
  created_at: string;
}

export interface ExchangeRate {
  id: string;
  user_id: string;
  from_currency: string;
  to_currency: string;
  rate: string;
  source: Exclude<ExchangeRateSource, "NATIVE_HTG">;
  effective_at: string;
  notes: string | null;
  created_at: string;
}

export interface SyncLog {
  id: string;
  user_id: string;
  binance_connection_id: string | null;
  trigger_type: "MANUAL" | "SCHEDULED_CRON" | "RETRY";
  status: SyncStatus;
  started_at: string;
  finished_at: string | null;
  orders_fetched: number;
  orders_inserted: number;
  orders_updated: number;
  orders_skipped_duplicate: number;
  error_code: string | null;
  error_message: string | null;
  details: Record<string, unknown>;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface DashboardMetrics {
  totalCapitalHtg: string;
  availableHtg: string;
  bankHtg: string;
  availableUsdt: string;
  reservedUsdt: string;
  usdtInventoryValuationHtg: string;
  capitalInvestedHtg: string;
  pendingCapitalHtg: string;
  totalPurchasesHtg: string;
  totalSalesHtg: string;
  totalPurchasedUsdt: string;
  totalSoldUsdt: string;
  grossProfitHtg: string;
  netProfitHtg: string;
  totalExpensesHtg: string;
  avgPurchasePriceHtg: string;
  avgSalePriceHtg: string;
  profitMarginPct: string;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  disputedCount: number;
  hasData: boolean;
  warnings: string[];
  dailySeries: DailySeriesPoint[];
  monthlySeries: MonthlySeriesPoint[];
}

export interface DailySeriesPoint {
  date: string;
  buyHtg: number;
  sellHtg: number;
  buyUsdt: number;
  sellUsdt: number;
  grossProfitHtg: number;
  expensesHtg: number;
  netProfitHtg: number;
  cumulativeCapitalHtg: number;
  txCount: number;
}

export interface MonthlySeriesPoint {
  month: string;
  buyHtg: number;
  sellHtg: number;
  netProfitHtg: number;
  expensesHtg: number;
  volumeHtg: number;
}
