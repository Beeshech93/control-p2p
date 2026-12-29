import { z } from "zod";

const positiveDecimalString = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,8})?$/.test(v) && Number(v) > 0, {
    message: "Debe ser un número decimal positivo (máx. 8 decimales).",
  });

const nonNegativeDecimalString = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,8})?$/.test(v) && Number(v) >= 0, {
    message: "Debe ser un número decimal mayor o igual a cero.",
  });

export const binanceConnectionSchema = z.object({
  label: z.string().min(2).max(80).default("Cuenta Principal Binance"),
  apiKey: z.string().min(16, "API Key inválida").max(128),
  apiSecret: z.string().min(16, "API Secret inválido").max(128),
});

export const manualOrderSchema = z.object({
  order_number: z.string().min(3).max(64),
  trade_type: z.enum(["BUY", "SELL"]),
  asset: z.string().min(2).max(12).default("USDT"),
  original_fiat: z.string().min(3).max(8).default("HTG"),
  asset_amount: positiveDecimalString,
  original_total_price: positiveDecimalString,
  original_unit_price: positiveDecimalString,
  commission_asset_amount: nonNegativeDecimalString.optional().default("0"),
  commission_fiat_htg: nonNegativeDecimalString.optional().default("0"),
  exchange_rate_to_htg: positiveDecimalString.optional().default("1"),
  exchange_rate_source: z
    .enum(["NATIVE_HTG", "MANUAL", "BINANCE_IMPLIED", "BANK", "SYSTEM"])
    .optional()
    .default("NATIVE_HTG"),
  order_status: z
    .enum([
      "PENDING",
      "TRADING",
      "BUYER_PAYED",
      "DISTRIBUTING",
      "COMPLETED",
      "IN_APPEAL",
      "CANCELLED",
      "CANCELLED_BY_SYSTEM",
    ])
    .default("COMPLETED"),
  counterparty_nickname: z.string().max(100).optional().nullable(),
  payment_method_name: z.string().max(100).optional().nullable(),
  order_created_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional().nullable(),
});

export const bankAccountSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(20).regex(/^[A-Za-z0-9_-]+$/),
  institution_name: z.string().min(2).max(100),
  account_number_masked: z.string().max(32).optional().nullable(),
  currency: z.string().min(3).max(8).default("HTG"),
  opening_balance: nonNegativeDecimalString.optional().default("0"),
});

export const expenseSchema = z.object({
  category: z.enum([
    "BANK_FEE",
    "BINANCE_FEE",
    "TRANSFER_FEE",
    "INTERNET_TELECOM",
    "TRANSPORT",
    "EXCHANGE_SPREAD",
    "SOFTWARE",
    "OTHER",
  ]),
  description: z.string().min(2).max(240),
  amount_original: positiveDecimalString,
  currency: z.string().min(3).max(8).default("HTG"),
  exchange_rate_to_htg: positiveDecimalString.optional().default("1"),
  paid_from_account_id: z.string().uuid().optional().nullable(),
  expense_date: z.string().datetime().optional(),
});

export const capitalMovementSchema = z.object({
  movement_type: z.enum([
    "OPENING_BALANCE",
    "BANK_DEPOSIT",
    "BANK_WITHDRAWAL",
    "FX_ADJUSTMENT",
    "MANUAL_ADJUSTMENT",
    "RECONCILIATION",
  ]),
  amount_htg: positiveDecimalString,
  from_account_id: z.string().uuid().optional().nullable(),
  to_account_id: z.string().uuid().optional().nullable(),
  description: z.string().min(3).max(300),
  transaction_date: z.string().datetime().optional(),
});

export const exchangeRateSchema = z.object({
  from_currency: z.string().min(3).max(8),
  to_currency: z.string().min(3).max(8).default("HTG"),
  rate: positiveDecimalString,
  source: z.enum(["MANUAL", "BINANCE_IMPLIED", "BANK", "SYSTEM"]).default("MANUAL"),
  notes: z.string().max(240).optional().nullable(),
});

export const profileSettingsSchema = z.object({
  full_name: z.string().max(120).optional(),
  locale: z.enum(["es", "en", "ht"]).optional(),
  sync_interval_minutes: z.number().int().min(5).max(1440).optional(),
});
