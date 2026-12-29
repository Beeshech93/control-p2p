import crypto from "crypto";
import type { OrderStatus, TradeType } from "./types";

const DEFAULT_BASE_URL = "https://api.binance.com";
const MAX_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30 days max interval per Binance docs
const MAX_LOOKBACK_MS = 180 * 24 * 60 * 60 * 1000; // ~6 months lookback limit
const MAX_ROWS_PER_PAGE = 100;

export interface BinanceC2COrderRaw {
  orderNumber: string;
  advNo?: string;
  tradeType: TradeType;
  asset: string;
  fiat: string;
  fiatSymbol?: string;
  amount: string;
  totalPrice: string;
  unitPrice: string;
  orderStatus: OrderStatus;
  createTime: number;
  commission?: string;
  takerCommissionRate?: string;
  takerCommission?: string;
  takerAmount?: string;
  counterPartNickName?: string;
  payMethodName?: string;
}

interface BinanceC2CResponse {
  code?: string;
  message?: string;
  data?: BinanceC2COrderRaw[];
  total?: number;
  success?: boolean;
  msg?: string;
}

interface BinanceApiRestrictions {
  ipRestrict?: boolean;
  enableReading?: boolean;
  enableWithdrawals?: boolean;
  enableSpotAndMarginTrading?: boolean;
  enableFutures?: boolean;
  enableInternalTransfer?: boolean;
}

export class BinanceApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryable: boolean;

  constructor(message: string, status: number, code: string, retryable = false) {
    super(message);
    this.name = "BinanceApiError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export interface BinanceClientOptions {
  apiKey: string;
  apiSecret: string;
  baseUrl?: string;
  recvWindow?: number;
  maxRetries?: number;
  fetchFn?: typeof fetch;
}

/**
 * Generates official Binance HMAC-SHA256 query signature.
 */
export function signBinanceQuery(queryString: string, apiSecret: string): string {
  return crypto
    .createHmac("sha256", apiSecret)
    .update(queryString)
    .digest("hex");
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  return search.toString();
}

export class BinanceP2PClient {
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly baseUrl: string;
  private readonly recvWindow: number;
  private readonly maxRetries: number;
  private readonly fetchFn: typeof fetch;

  constructor(options: BinanceClientOptions) {
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.baseUrl = (options.baseUrl || process.env.BINANCE_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
    this.recvWindow = Math.min(options.recvWindow ?? 10000, 60000);
    this.maxRetries = options.maxRetries ?? 3;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  private async signedGet<T>(
    path: string,
    params: Record<string, string | number | undefined> = {}
  ): Promise<T> {
    let attempt = 0;

    while (true) {
      const timestamp = Date.now();
      const queryWithoutSig = buildQuery({
        ...params,
        recvWindow: this.recvWindow,
        timestamp,
      });
      const signature = signBinanceQuery(queryWithoutSig, this.apiSecret);
      const url = `${this.baseUrl}${path}?${queryWithoutSig}&signature=${signature}`;

      try {
        const res = await this.fetchFn(url, {
          method: "GET",
          headers: {
            "X-MBX-APIKEY": this.apiKey,
            Accept: "application/json",
          },
          cache: "no-store",
        });

        // Rate limit handling (429 / 418)
        if (res.status === 429 || res.status === 418) {
          const retryAfter = Number(res.headers.get("retry-after") || "2");
          if (attempt < this.maxRetries) {
            attempt += 1;
            const backoffMs = Math.max(retryAfter * 1000, 500 * Math.pow(2, attempt));
            await new Promise((r) => setTimeout(r, backoffMs));
            continue;
          }
          throw new BinanceApiError(
            "Límite de peticiones de Binance excedido (rate limit). Intenta nuevamente más tarde.",
            res.status,
            String(res.status),
            true
          );
        }

        const body = (await res.json().catch(() => ({}))) as T & {
          code?: string | number;
          msg?: string;
          message?: string;
          success?: boolean;
        };

        if (!res.ok) {
          const errCode = String(body.code ?? res.status);
          const errMsg =
            body.msg ||
            body.message ||
            `Error HTTP ${res.status} al consultar Binance API.`;
          const retryable = res.status >= 500;
          if (retryable && attempt < this.maxRetries) {
            attempt += 1;
            await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
            continue;
          }
          throw new BinanceApiError(errMsg, res.status, errCode, retryable);
        }

        return body;
      } catch (err) {
        if (err instanceof BinanceApiError) {
          throw err;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
          continue;
        }
        throw new BinanceApiError(
          err instanceof Error ? err.message : "Error de red al conectar con Binance.",
          0,
          "NETWORK_ERROR",
          true
        );
      }
    }
  }

  /**
   * Verifies API key permissions via official /sapi/v1/account/apiRestrictions.
   * Ensures read-only usage (warns/rejects if withdrawals or trading are enabled).
   */
  async verifyReadOnlyPermissions(): Promise<{
    isReadOnly: boolean;
    enableReading: boolean;
    enableWithdrawals: boolean;
    enableSpotAndMarginTrading: boolean;
    enableFutures: boolean;
    enableInternalTransfer: boolean;
    ipRestrict: boolean;
  }> {
    const data = await this.signedGet<BinanceApiRestrictions>(
      "/sapi/v1/account/apiRestrictions"
    );

    const enableReading = Boolean(data.enableReading);
    const enableWithdrawals = Boolean(data.enableWithdrawals);
    const enableSpotAndMarginTrading = Boolean(data.enableSpotAndMarginTrading);
    const enableFutures = Boolean(data.enableFutures);
    const enableInternalTransfer = Boolean(data.enableInternalTransfer);
    const isReadOnly =
      enableReading &&
      !enableWithdrawals &&
      !enableSpotAndMarginTrading &&
      !enableFutures &&
      !enableInternalTransfer;

    return {
      isReadOnly,
      enableReading,
      enableWithdrawals,
      enableSpotAndMarginTrading,
      enableFutures,
      enableInternalTransfer,
      ipRestrict: Boolean(data.ipRestrict),
    };
  }

  /**
   * Fetches C2C (P2P) order history using the official endpoint:
   * GET /sapi/v1/c2c/orderMatch/listUserOrderHistory
   * Respects the 30-day window limit and pagination (max 100 rows per page).
   */
  async fetchOrderHistoryPage(params: {
    tradeType: TradeType;
    startTimestamp?: number;
    endTimestamp?: number;
    page?: number;
    rows?: number;
  }): Promise<BinanceC2COrderRaw[]> {
    const res = await this.signedGet<BinanceC2CResponse>(
      "/sapi/v1/c2c/orderMatch/listUserOrderHistory",
      {
        tradeType: params.tradeType,
        startTimestamp: params.startTimestamp,
        endTimestamp: params.endTimestamp,
        page: params.page ?? 1,
        rows: Math.min(params.rows ?? MAX_ROWS_PER_PAGE, MAX_ROWS_PER_PAGE),
      }
    );

    if (res.success === false || (res.code && res.code !== "000000")) {
      throw new BinanceApiError(
        res.message || res.msg || "Respuesta de error en Binance C2C API.",
        400,
        String(res.code ?? "C2C_ERROR"),
        false
      );
    }

    return Array.isArray(res.data) ? res.data : [];
  }

  /**
   * Fetches all BUY and SELL orders between startTimestamp and endTimestamp,
   * automatically chunking into 30-day windows (within the 6-month API limit)
   * and paginating every page. Deduplicates by orderNumber.
   */
  async fetchAllOrders(params?: {
    startTimestamp?: number;
    endTimestamp?: number;
    maxPagesPerWindow?: number;
  }): Promise<BinanceC2COrderRaw[]> {
    const now = Date.now();
    const earliestAllowed = now - MAX_LOOKBACK_MS + 60_000;
    const end = Math.min(params?.endTimestamp ?? now, now);
    const start = Math.max(
      params?.startTimestamp ?? end - MAX_WINDOW_MS,
      earliestAllowed
    );
    const maxPages = params?.maxPagesPerWindow ?? 20;

    const seen = new Map<string, BinanceC2COrderRaw>();
    const tradeTypes: TradeType[] = ["BUY", "SELL"];

    for (const tradeType of tradeTypes) {
      let windowStart = start;
      while (windowStart < end) {
        const windowEnd = Math.min(windowStart + MAX_WINDOW_MS - 1000, end);

        for (let page = 1; page <= maxPages; page++) {
          const rows = await this.fetchOrderHistoryPage({
            tradeType,
            startTimestamp: windowStart,
            endTimestamp: windowEnd,
            page,
            rows: MAX_ROWS_PER_PAGE,
          });

          for (const row of rows) {
            if (row.orderNumber) {
              seen.set(row.orderNumber, row);
            }
          }

          if (rows.length < MAX_ROWS_PER_PAGE) {
            break;
          }
        }

        windowStart = windowEnd + 1000;
      }
    }

    return [...seen.values()].sort((a, b) => a.createTime - b.createTime);
  }
}
