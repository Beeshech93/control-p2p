-- ==============================================================================
-- P2P CONTROL HTG — Supabase PostgreSQL Initial Schema & RLS Policies
-- Migration: 0001_initial_schema.sql
-- ==============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. PROFILES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  locale TEXT NOT NULL DEFAULT 'es' CHECK (locale IN ('es', 'en', 'ht')),
  base_currency TEXT NOT NULL DEFAULT 'HTG',
  sync_interval_minutes INTEGER NOT NULL DEFAULT 15 CHECK (sync_interval_minutes >= 5 AND sync_interval_minutes <= 1440),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 2. BINANCE CONNECTIONS (Encrypted API credentials stored server-side ONLY)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.binance_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Cuenta Principal Binance',
  api_key_encrypted TEXT NOT NULL,
  api_secret_encrypted TEXT NOT NULL,
  api_key_fingerprint TEXT NOT NULL,
  permissions_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_read_only BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'DISCONNECTED' CHECK (status IN ('CONNECTED', 'DISCONNECTED', 'ERROR', 'SYNCING')),
  last_sync_at TIMESTAMPTZ,
  next_sync_at TIMESTAMPTZ,
  last_error_code TEXT,
  last_error_message TEXT,
  sync_cursor_timestamp BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, api_key_fingerprint)
);

-- ==============================================================================
-- 3. EXCHANGE RATES (Auditable conversion rates to HTG)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.exchange_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL DEFAULT 'HTG',
  rate NUMERIC(20, 8) NOT NULL CHECK (rate > 0),
  source TEXT NOT NULL DEFAULT 'MANUAL' CHECK (source IN ('MANUAL', 'BINANCE_IMPLIED', 'BANK', 'SYSTEM')),
  effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exchange_rates_user_pair
  ON public.exchange_rates (user_id, from_currency, to_currency, effective_at DESC);

-- ==============================================================================
-- 4. CAPITAL ACCOUNTS (Chart of Accounts for double-entry HTG/USDT ledger)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.capital_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (
    account_type IN (
      'CASH_HTG',
      'BANK_HTG',
      'USDT_INVENTORY',
      'PENDING_SETTLEMENT',
      'FEE_EXPENSE',
      'PROFIT_LOSS',
      'EQUITY_OPENING'
    )
  ),
  currency TEXT NOT NULL DEFAULT 'HTG',
  institution_name TEXT,
  account_number_masked TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  current_balance NUMERIC(24, 8) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, code)
);

CREATE INDEX IF NOT EXISTS idx_capital_accounts_user_type
  ON public.capital_accounts (user_id, account_type);

-- ==============================================================================
-- 5. P2P ORDERS (Imported from Binance C2C API or recorded manually)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.p2p_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  binance_connection_id UUID REFERENCES public.binance_connections(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL,
  adv_no TEXT,
  source TEXT NOT NULL DEFAULT 'BINANCE_API' CHECK (source IN ('BINANCE_API', 'MANUAL')),
  trade_type TEXT NOT NULL CHECK (trade_type IN ('BUY', 'SELL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  original_fiat TEXT NOT NULL,
  original_fiat_symbol TEXT,
  asset_amount NUMERIC(24, 8) NOT NULL CHECK (asset_amount > 0),
  original_total_price NUMERIC(24, 8) NOT NULL CHECK (original_total_price >= 0),
  original_unit_price NUMERIC(24, 8) NOT NULL CHECK (original_unit_price >= 0),
  commission_asset_amount NUMERIC(24, 8) NOT NULL DEFAULT 0 CHECK (commission_asset_amount >= 0),
  commission_fiat_htg NUMERIC(24, 8) NOT NULL DEFAULT 0 CHECK (commission_fiat_htg >= 0),
  -- Auditable HTG conversion fields
  exchange_rate_to_htg NUMERIC(20, 8) NOT NULL DEFAULT 1 CHECK (exchange_rate_to_htg > 0),
  exchange_rate_source TEXT NOT NULL DEFAULT 'NATIVE_HTG' CHECK (
    exchange_rate_source IN ('NATIVE_HTG', 'MANUAL', 'BINANCE_IMPLIED', 'BANK', 'SYSTEM')
  ),
  total_price_htg NUMERIC(24, 8) NOT NULL CHECK (total_price_htg >= 0),
  unit_price_htg NUMERIC(24, 8) NOT NULL CHECK (unit_price_htg >= 0),
  -- Cost basis & realized P&L snapshot (populated for completed orders by financial engine)
  cost_basis_htg NUMERIC(24, 8),
  realized_profit_htg NUMERIC(24, 8),
  order_status TEXT NOT NULL CHECK (
    order_status IN (
      'PENDING',
      'TRADING',
      'BUYER_PAYED',
      'DISTRIBUTING',
      'COMPLETED',
      'IN_APPEAL',
      'CANCELLED',
      'CANCELLED_BY_SYSTEM'
    )
  ),
  counterparty_nickname TEXT,
  payment_method_name TEXT,
  binance_create_time BIGINT,
  order_created_at TIMESTAMPTZ NOT NULL,
  order_completed_at TIMESTAMPTZ,
  reconciled BOOLEAN NOT NULL DEFAULT FALSE,
  reconciled_at TIMESTAMPTZ,
  ledger_posted BOOLEAN NOT NULL DEFAULT FALSE,
  raw_payload JSONB,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, order_number)
);

CREATE INDEX IF NOT EXISTS idx_p2p_orders_user_status
  ON public.p2p_orders (user_id, order_status, order_created_at DESC);
CREATE INDEX IF NOT EXISTS idx_p2p_orders_user_type_date
  ON public.p2p_orders (user_id, trade_type, order_created_at DESC);

-- ==============================================================================
-- 6. LEDGER TRANSACTIONS (Header for balanced double-entry accounting)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.ledger_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (
    transaction_type IN (
      'OPENING_BALANCE',
      'P2P_BUY',
      'P2P_SELL',
      'BANK_DEPOSIT',
      'BANK_WITHDRAWAL',
      'EXPENSE',
      'FX_ADJUSTMENT',
      'MANUAL_ADJUSTMENT',
      'RECONCILIATION'
    )
  ),
  reference_type TEXT,
  reference_id UUID,
  description TEXT NOT NULL,
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  total_debit_htg NUMERIC(24, 8) NOT NULL CHECK (total_debit_htg >= 0),
  total_credit_htg NUMERIC(24, 8) NOT NULL CHECK (total_credit_htg >= 0),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_balanced_transaction CHECK (total_debit_htg = total_credit_htg)
);

CREATE INDEX IF NOT EXISTS idx_ledger_tx_user_date
  ON public.ledger_transactions (user_id, transaction_date DESC);

-- ==============================================================================
-- 7. LEDGER ENTRIES (Individual debit/credit lines)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ledger_transaction_id UUID NOT NULL REFERENCES public.ledger_transactions(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES public.capital_accounts(id) ON DELETE RESTRICT,
  entry_side TEXT NOT NULL CHECK (entry_side IN ('DEBIT', 'CREDIT')),
  amount_htg NUMERIC(24, 8) NOT NULL CHECK (amount_htg >= 0),
  asset_quantity NUMERIC(24, 8),
  asset_code TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_tx
  ON public.ledger_entries (ledger_transaction_id);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_account
  ON public.ledger_entries (user_id, account_id, created_at DESC);

-- ==============================================================================
-- 8. EXPENSES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (
    category IN (
      'BANK_FEE',
      'BINANCE_FEE',
      'TRANSFER_FEE',
      'INTERNET_TELECOM',
      'TRANSPORT',
      'EXCHANGE_SPREAD',
      'SOFTWARE',
      'OTHER'
    )
  ),
  description TEXT NOT NULL,
  amount_original NUMERIC(24, 8) NOT NULL CHECK (amount_original > 0),
  currency TEXT NOT NULL DEFAULT 'HTG',
  exchange_rate_to_htg NUMERIC(20, 8) NOT NULL DEFAULT 1 CHECK (exchange_rate_to_htg > 0),
  amount_htg NUMERIC(24, 8) NOT NULL CHECK (amount_htg > 0),
  paid_from_account_id UUID REFERENCES public.capital_accounts(id) ON DELETE SET NULL,
  expense_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ledger_transaction_id UUID REFERENCES public.ledger_transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_user_date
  ON public.expenses (user_id, expense_date DESC);

-- ==============================================================================
-- 9. DAILY SUMMARIES (Cached daily financial rollups derived from real orders)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.daily_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  summary_date DATE NOT NULL,
  buy_volume_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  sell_volume_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  buy_usdt NUMERIC(24, 8) NOT NULL DEFAULT 0,
  sell_usdt NUMERIC(24, 8) NOT NULL DEFAULT 0,
  gross_profit_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  expenses_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  net_profit_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  avg_buy_price_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  avg_sell_price_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  ending_usdt_balance NUMERIC(24, 8) NOT NULL DEFAULT 0,
  ending_htg_cash NUMERIC(24, 8) NOT NULL DEFAULT 0,
  ending_total_capital_htg NUMERIC(24, 8) NOT NULL DEFAULT 0,
  completed_count INTEGER NOT NULL DEFAULT 0,
  pending_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, summary_date)
);

-- ==============================================================================
-- 10. SYNC LOGS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  binance_connection_id UUID REFERENCES public.binance_connections(id) ON DELETE SET NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('MANUAL', 'SCHEDULED_CRON', 'RETRY')),
  status TEXT NOT NULL CHECK (status IN ('RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  orders_fetched INTEGER NOT NULL DEFAULT 0,
  orders_inserted INTEGER NOT NULL DEFAULT 0,
  orders_updated INTEGER NOT NULL DEFAULT 0,
  orders_skipped_duplicate INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  error_message TEXT,
  details JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_user_started
  ON public.sync_logs (user_id, started_at DESC);

-- ==============================================================================
-- 11. AUDIT LOGS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created
  ON public.audit_logs (user_id, created_at DESC);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Strictly isolate every table per authenticated user.
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.binance_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capital_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.p2p_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Binance connections: NO browser SELECT on encrypted columns — enforced via API routes;
-- RLS still restricts rows to owner if accessed directly.
CREATE POLICY "binance_connections_select_own" ON public.binance_connections FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "binance_connections_insert_own" ON public.binance_connections FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "binance_connections_update_own" ON public.binance_connections FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "binance_connections_delete_own" ON public.binance_connections FOR DELETE USING (auth.uid() = user_id);

-- Exchange rates
CREATE POLICY "exchange_rates_all_own" ON public.exchange_rates FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Capital accounts
CREATE POLICY "capital_accounts_all_own" ON public.capital_accounts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- P2P orders
CREATE POLICY "p2p_orders_all_own" ON public.p2p_orders FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Ledger transactions
CREATE POLICY "ledger_transactions_all_own" ON public.ledger_transactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Ledger entries
CREATE POLICY "ledger_entries_all_own" ON public.ledger_entries FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Expenses
CREATE POLICY "expenses_all_own" ON public.expenses FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Daily summaries
CREATE POLICY "daily_summaries_all_own" ON public.daily_summaries FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Sync logs
CREATE POLICY "sync_logs_all_own" ON public.sync_logs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit logs (insert + select only; immutable audit trail)
CREATE POLICY "audit_logs_select_own" ON public.audit_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "audit_logs_insert_own" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ==============================================================================
-- AUTOMATIC PROFILE & DEFAULT CHART OF ACCOUNTS TRIGGER ON SIGNUP
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;

  -- Create default system chart of accounts for double-entry HTG accounting
  INSERT INTO public.capital_accounts (user_id, code, name, account_type, currency, is_system)
  VALUES
    (NEW.id, '1000', 'Caja HTG Disponible', 'CASH_HTG', 'HTG', TRUE),
    (NEW.id, '1100', 'Inventario USDT', 'USDT_INVENTORY', 'USDT', TRUE),
    (NEW.id, '1200', 'Liquidación Pendiente', 'PENDING_SETTLEMENT', 'HTG', TRUE),
    (NEW.id, '3000', 'Capital Inicial / Patrimonio', 'EQUITY_OPENING', 'HTG', TRUE),
    (NEW.id, '4000', 'Ganancias y Pérdidas Realizadas', 'PROFIT_LOSS', 'HTG', TRUE),
    (NEW.id, '5000', 'Comisiones y Gastos Operativos', 'FEE_EXPENSE', 'HTG', TRUE)
  ON CONFLICT (user_id, code) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper function to auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_binance_conn_updated_at ON public.binance_connections;
CREATE TRIGGER trg_binance_conn_updated_at BEFORE UPDATE ON public.binance_connections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_capital_accounts_updated_at ON public.capital_accounts;
CREATE TRIGGER trg_capital_accounts_updated_at BEFORE UPDATE ON public.capital_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_p2p_orders_updated_at ON public.p2p_orders;
CREATE TRIGGER trg_p2p_orders_updated_at BEFORE UPDATE ON public.p2p_orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- SECURITY: Safe view for binance_connections that omits encrypted secrets
-- ==============================================================================
CREATE OR REPLACE VIEW public.binance_connections_safe AS
SELECT
  id,
  user_id,
  label,
  api_key_fingerprint,
  permissions_verified,
  is_read_only,
  status,
  last_sync_at,
  next_sync_at,
  last_error_code,
  last_error_message,
  sync_cursor_timestamp,
  created_at,
  updated_at
FROM public.binance_connections;
