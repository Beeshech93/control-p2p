import { describe, expect, it, vi } from "vitest";
import crypto from "crypto";
import {
  BinanceApiError,
  BinanceP2PClient,
  signBinanceQuery,
} from "@/lib/binance-client";
import {
  createApiKeyFingerprint,
  decryptSecret,
  encryptSecret,
  safeEqual,
} from "@/lib/crypto";

describe("Binance P2P Client & Security", () => {
  it("computes valid HMAC-SHA256 signature matching official Binance specification", () => {
    const query = "tradeType=BUY&timestamp=1700000000000";
    const secret = "test_secret_key_123456";
    const expected = crypto
      .createHmac("sha256", secret)
      .update(query)
      .digest("hex");
    expect(signBinanceQuery(query, secret)).toBe(expected);
  });

  it("deduplicates orders and handles BUY + SELL responses cleanly", async () => {
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      const isBuy = url.includes("tradeType=BUY");
      return Promise.resolve(
        new Response(
          JSON.stringify({
            code: "000000",
            message: "success",
            success: true,
            data: [
              {
                orderNumber: isBuy ? "BUY-1" : "SELL-1",
                tradeType: isBuy ? "BUY" : "SELL",
                asset: "USDT",
                fiat: "USD",
                amount: "100.00000000",
                totalPrice: isBuy ? "100.00" : "104.00",
                unitPrice: isBuy ? "1.00" : "1.04",
                orderStatus: "COMPLETED",
                createTime: 1700000000000,
              },
            ],
          }),
          { status: 200 }
        )
      );
    });

    const client = new BinanceP2PClient({
      apiKey: "test_api_key_0123456789",
      apiSecret: "test_api_secret_0123456789",
      fetchFn: mockFetch,
    });

    const orders = await client.fetchAllOrders();
    expect(orders.length).toBe(2);
    expect(orders.map((o) => o.orderNumber).sort()).toEqual(["BUY-1", "SELL-1"]);
  });

  it("retries on HTTP 429 rate limit and succeeds", async () => {
    let calls = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.resolve(
          new Response(JSON.stringify({ msg: "Too many requests" }), {
            status: 429,
            headers: { "retry-after": "0" },
          })
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            code: "000000",
            success: true,
            data: [],
          }),
          { status: 200 }
        )
      );
    });

    const client = new BinanceP2PClient({
      apiKey: "test_api_key_0123456789",
      apiSecret: "test_api_secret_0123456789",
      maxRetries: 2,
      fetchFn: mockFetch,
    });

    const rows = await client.fetchOrderHistoryPage({ tradeType: "BUY" });
    expect(rows).toEqual([]);
    expect(calls).toBe(2);
  });

  it("throws typed BinanceApiError on non-retryable 403 permission error", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: -2015, msg: "Invalid API-key or permissions" }), {
        status: 403,
      })
    );

    const client = new BinanceP2PClient({
      apiKey: "bad_key_0123456789",
      apiSecret: "bad_secret_0123456789",
      fetchFn: mockFetch,
    });

    await expect(
      client.fetchOrderHistoryPage({ tradeType: "SELL" })
    ).rejects.toBeInstanceOf(BinanceApiError);
  });

  it("verifies read-only API restrictions properly", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          enableReading: true,
          enableWithdrawals: false,
          enableSpotAndMarginTrading: false,
          enableFutures: false,
          enableInternalTransfer: false,
          ipRestrict: true,
        }),
        { status: 200 }
      )
    );

    const client = new BinanceP2PClient({
      apiKey: "k",
      apiSecret: "s",
      fetchFn: mockFetch,
    });

    const perms = await client.verifyReadOnlyPermissions();
    expect(perms.isReadOnly).toBe(true);
    expect(perms.ipRestrict).toBe(true);
  });

  it("encrypts and decrypts secrets with AES-256-GCM and detects tampering", () => {
    process.env.ENCRYPTION_MASTER_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    const original = "super_secret_binance_api_key_value";
    const encrypted = encryptSecret(original);
    expect(encrypted).not.toContain(original);
    expect(decryptSecret(encrypted)).toBe(original);

    const tampered = encrypted.slice(0, -2) + (encrypted.endsWith("00") ? "ff" : "00");
    expect(() => decryptSecret(tampered)).toThrow();

    const fp = createApiKeyFingerprint(original);
    expect(fp).toContain("alue");
    expect(fp).not.toContain(original);

    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
