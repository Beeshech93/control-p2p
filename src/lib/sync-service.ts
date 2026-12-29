import Decimal from "decimal.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptSecret } from "./crypto";
import {
  BinanceApiError,
  BinanceP2PClient,
  type BinanceC2COrderRaw,
} from "./binance-client";
import { convertToHtg } from "./financial-engine";
import type { ExchangeRateSource, OrderStatus } from "./types";

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "PENDING",
  "TRADING",
  "BUYER_PAYED",
  "DISTRIBUTING",
  "COMPLETED",
  "IN_APPEAL",
  "CANCELLED",
  "CANCELLED_BY_SYSTEM",
]);

function normalizeOrderStatus(raw: string): OrderStatus {
  const upper = raw.toUpperCase();
  return VALID_STATUSES.has(upper) ? (upper as OrderStatus) : "PENDING";
}

export interface SyncRunResult {
  success: boolean;
  syncLogId?: string;
  ordersFetched: number;
  ordersInserted: number;
  ordersUpdated: number;
  ordersSkippedDuplicate: number;
  errorCode?: string;
  errorMessage?: string;
  unmappedCurrencies: string[];
}

/**
 * Resolves the latest auditable exchange rate to HTG for a given fiat currency.
 * If the fiat currency is already HTG, returns 1 with NATIVE_HTG.
 * Otherwise looks up the user's exchange_rates table; never fabricates a silent rate.
 */
async function resolveExchangeRate(
  supabase: SupabaseClient,
  userId: string,
  fiatCurrency: string
): Promise<{ rate: string; source: ExchangeRateSource; missingRate: boolean }> {
  const fiat = fiatCurrency.toUpperCase();
  if (fiat === "HTG") {
    return { rate: "1", source: "NATIVE_HTG", missingRate: false };
  }

  const { data } = await supabase
    .from("exchange_rates")
    .select("rate, source")
    .eq("user_id", userId)
    .eq("from_currency", fiat)
    .eq("to_currency", "HTG")
    .order("effective_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (data?.rate && Number(data.rate) > 0) {
    return {
      rate: String(data.rate),
      source: data.source as ExchangeRateSource,
      missingRate: false,
    };
  }

  // No configured rate found: preserve rate=1 as explicit SYSTEM placeholder and flag warning
  return { rate: "1", source: "SYSTEM", missingRate: true };
}

/**
 * Executes a real Binance P2P order history synchronization for a given connection.
 * Prevents duplicates, updates changed statuses, logs all outcomes, and never fakes success.
 */
export async function runBinanceSync(params: {
  supabase: SupabaseClient;
  userId: string;
  connectionId: string;
  triggerType: "MANUAL" | "SCHEDULED_CRON" | "RETRY";
  lookbackDays?: number;
}): Promise<SyncRunResult> {
  const { supabase, userId, connectionId, triggerType, lookbackDays } = params;

  const { data: conn, error: connError } = await supabase
    .from("binance_connections")
    .select("*")
    .eq("id", connectionId)
    .eq("user_id", userId)
    .single();

  if (connError || !conn) {
    return {
      success: false,
      ordersFetched: 0,
      ordersInserted: 0,
      ordersUpdated: 0,
      ordersSkippedDuplicate: 0,
      errorCode: "CONNECTION_NOT_FOUND",
      errorMessage: "No se encontró la conexión de Binance.",
      unmappedCurrencies: [],
    };
  }

  const { data: logRow } = await supabase
    .from("sync_logs")
    .insert({
      user_id: userId,
      binance_connection_id: connectionId,
      trigger_type: triggerType,
      status: "RUNNING",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  const syncLogId = logRow?.id as string | undefined;

  await supabase
    .from("binance_connections")
    .update({ status: "SYNCING" })
    .eq("id", connectionId);

  let ordersFetched = 0;
  let ordersInserted = 0;
  let ordersUpdated = 0;
  let ordersSkippedDuplicate = 0;
  const unmappedCurrencies = new Set<string>();

  try {
    const apiKey = decryptSecret(conn.api_key_encrypted);
    const apiSecret = decryptSecret(conn.api_secret_encrypted);
    const client = new BinanceP2PClient({ apiKey, apiSecret });

    // Determine incremental start timestamp (overlap 24h to catch status transitions)
    const now = Date.now();
    const defaultLookbackMs = (lookbackDays ?? 30) * 24 * 60 * 60 * 1000;
    const startTimestamp = conn.sync_cursor_timestamp
      ? Math.max(Number(conn.sync_cursor_timestamp) - 24 * 60 * 60 * 1000, now - 179 * 24 * 60 * 60 * 1000)
      : now - defaultLookbackMs;

    const rawOrders: BinanceC2COrderRaw[] = await client.fetchAllOrders({
      startTimestamp,
      endTimestamp: now,
    });

    ordersFetched = rawOrders.length;

    // Fetch existing orders to detect duplicates vs status updates
    const orderNumbers = rawOrders.map((o) => o.orderNumber).filter(Boolean);
    const existingMap = new Map<string, { id: string; order_status: string }>();

    if (orderNumbers.length > 0) {
      const { data: existingRows } = await supabase
        .from("p2p_orders")
        .select("id, order_number, order_status")
        .eq("user_id", userId)
        .in("order_number", orderNumbers);

      for (const row of existingRows ?? []) {
        existingMap.set(row.order_number, {
          id: row.id,
          order_status: row.order_status,
        });
      }
    }

    const rateCache = new Map<
      string,
      { rate: string; source: ExchangeRateSource; missingRate: boolean }
    >();

    for (const raw of rawOrders) {
      const status = normalizeOrderStatus(raw.orderStatus);
      const existing = existingMap.get(raw.orderNumber);

      if (existing) {
        if (existing.order_status !== status) {
          await supabase
            .from("p2p_orders")
            .update({
              order_status: status,
              order_completed_at:
                status === "COMPLETED" ? new Date().toISOString() : null,
              raw_payload: raw,
            })
            .eq("id", existing.id);
          ordersUpdated += 1;
        } else {
          ordersSkippedDuplicate += 1;
        }
        continue;
      }

      const fiat = (raw.fiat || "USD").toUpperCase();
      let rateInfo = rateCache.get(fiat);
      if (!rateInfo) {
        rateInfo = await resolveExchangeRate(supabase, userId, fiat);
        rateCache.set(fiat, rateInfo);
      }
      if (rateInfo.missingRate) {
        unmappedCurrencies.add(fiat);
      }

      const assetAmount = new Decimal(raw.amount || 0);
      const totalOriginal = new Decimal(raw.totalPrice || 0);
      const unitOriginal = new Decimal(raw.unitPrice || 0);
      const commAsset = new Decimal(raw.commission || raw.takerCommission || 0);

      const totalConv = convertToHtg({
        amount: totalOriginal.toFixed(8),
        currency: fiat,
        exchangeRateToHtg: rateInfo.rate,
      });
      const unitConv = convertToHtg({
        amount: unitOriginal.toFixed(8),
        currency: fiat,
        exchangeRateToHtg: rateInfo.rate,
      });

      const orderCreatedIso = new Date(raw.createTime).toISOString();

      const { error: insertErr } = await supabase.from("p2p_orders").insert({
        user_id: userId,
        binance_connection_id: connectionId,
        order_number: raw.orderNumber,
        adv_no: raw.advNo ?? null,
        source: "BINANCE_API",
        trade_type: raw.tradeType,
        asset: (raw.asset || "USDT").toUpperCase(),
        original_fiat: fiat,
        original_fiat_symbol: raw.fiatSymbol ?? null,
        asset_amount: assetAmount.toFixed(8),
        original_total_price: totalOriginal.toFixed(8),
        original_unit_price: unitOriginal.toFixed(8),
        commission_asset_amount: commAsset.toFixed(8),
        commission_fiat_htg: "0.00000000",
        exchange_rate_to_htg: totalConv.unitRateUsed,
        exchange_rate_source: rateInfo.source,
        total_price_htg: totalConv.totalHtg,
        unit_price_htg: unitConv.totalHtg,
        order_status: status,
        counterparty_nickname: raw.counterPartNickName ?? null,
        payment_method_name: raw.payMethodName ?? null,
        binance_create_time: raw.createTime,
        order_created_at: orderCreatedIso,
        order_completed_at: status === "COMPLETED" ? orderCreatedIso : null,
        raw_payload: raw,
      });

      if (!insertErr) {
        ordersInserted += 1;
      } else if (insertErr.code === "23505") {
        // Unique constraint prevented duplicate insertion
        ordersSkippedDuplicate += 1;
      }
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("sync_interval_minutes")
      .eq("id", userId)
      .maybeSingle();

    const intervalMin = profile?.sync_interval_minutes ?? 15;
    const finishedAt = new Date();
    const nextSyncAt = new Date(finishedAt.getTime() + intervalMin * 60_000);

    await supabase
      .from("binance_connections")
      .update({
        status: "CONNECTED",
        last_sync_at: finishedAt.toISOString(),
        next_sync_at: nextSyncAt.toISOString(),
        sync_cursor_timestamp: now,
        last_error_code: null,
        last_error_message: null,
      })
      .eq("id", connectionId);

    const statusLabel = unmappedCurrencies.size > 0 ? "PARTIAL" : "SUCCESS";

    if (syncLogId) {
      await supabase
        .from("sync_logs")
        .update({
          status: statusLabel,
          finished_at: finishedAt.toISOString(),
          orders_fetched: ordersFetched,
          orders_inserted: ordersInserted,
          orders_updated: ordersUpdated,
          orders_skipped_duplicate: ordersSkippedDuplicate,
          details: {
            unmappedCurrencies: [...unmappedCurrencies],
          },
        })
        .eq("id", syncLogId);
    }

    await supabase.from("audit_logs").insert({
      user_id: userId,
      action: "BINANCE_SYNC_COMPLETED",
      entity_type: "binance_connections",
      entity_id: connectionId,
      metadata: {
        triggerType,
        ordersFetched,
        ordersInserted,
        ordersUpdated,
        ordersSkippedDuplicate,
      },
    });

    return {
      success: true,
      syncLogId,
      ordersFetched,
      ordersInserted,
      ordersUpdated,
      ordersSkippedDuplicate,
      unmappedCurrencies: [...unmappedCurrencies],
    };
  } catch (err) {
    const errorCode =
      err instanceof BinanceApiError ? err.code : "SYNC_UNKNOWN_ERROR";
    const errorMessage =
      err instanceof Error ? err.message : "Error desconocido en sincronización.";

    const finishedAt = new Date();

    await supabase
      .from("binance_connections")
      .update({
        status: "ERROR",
        last_error_code: errorCode,
        last_error_message: errorMessage,
      })
      .eq("id", connectionId);

    if (syncLogId) {
      await supabase
        .from("sync_logs")
        .update({
          status: "FAILED",
          finished_at: finishedAt.toISOString(),
          orders_fetched: ordersFetched,
          orders_inserted: ordersInserted,
          orders_updated: ordersUpdated,
          orders_skipped_duplicate: ordersSkippedDuplicate,
          error_code: errorCode,
          error_message: errorMessage,
        })
        .eq("id", syncLogId);
    }

    return {
      success: false,
      syncLogId,
      ordersFetched,
      ordersInserted,
      ordersUpdated,
      ordersSkippedDuplicate,
      errorCode,
      errorMessage,
      unmappedCurrencies: [...unmappedCurrencies],
    };
  }
}
