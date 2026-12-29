import { describe, expect, it } from "vitest";
import {
  calculateProfitAndMargin,
  convertToHtg,
  evaluateWeightedAverageInventory,
  validateBalancedEntries,
  type WeightedAverageOrderInput,
} from "@/lib/financial-engine";

describe("Financial Engine — Weighted Average Cost (WAC)", () => {
  it("calculates weighted-average cost and realized profit accurately across multiple buys and sells", () => {
    const orders: WeightedAverageOrderInput[] = [
      {
        id: "1",
        order_number: "ORD-001",
        trade_type: "BUY",
        asset_amount: "100",
        total_price_htg: "13000", // 130 HTG/USDT
        order_status: "COMPLETED",
        order_created_at: "2026-01-01T10:00:00Z",
      },
      {
        id: "2",
        order_number: "ORD-002",
        trade_type: "BUY",
        asset_amount: "100",
        total_price_htg: "13400", // 134 HTG/USDT -> Avg = 132 HTG/USDT
        order_status: "COMPLETED",
        order_created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "3",
        order_number: "ORD-003",
        trade_type: "SELL",
        asset_amount: "50",
        total_price_htg: "6900", // 138 HTG/USDT -> Cost = 50*132 = 6600 -> Profit = 300
        order_status: "COMPLETED",
        order_created_at: "2026-01-03T10:00:00Z",
      },
    ];

    const res = evaluateWeightedAverageInventory(orders);

    expect(Number(res.totalAcquiredUsdt)).toBeCloseTo(200, 6);
    expect(Number(res.totalSoldUsdt)).toBeCloseTo(50, 6);
    expect(Number(res.availableUsdt)).toBeCloseTo(150, 6);
    expect(Number(res.averageCostHtg)).toBeCloseTo(132, 6);
    expect(Number(res.inventoryValuationHtg)).toBeCloseTo(19800, 6);
    expect(Number(res.grossProfitHtg)).toBeCloseTo(300, 6);
    expect(res.completedCount).toBe(3);
    expect(res.negativeInventoryDetected).toBe(false);
  });

  it("never counts pending, cancelled, or disputed orders as realized profit", () => {
    const orders: WeightedAverageOrderInput[] = [
      {
        id: "1",
        order_number: "ORD-BUY-1",
        trade_type: "BUY",
        asset_amount: "100",
        total_price_htg: "13000",
        order_status: "COMPLETED",
        order_created_at: "2026-01-01T10:00:00Z",
      },
      {
        id: "2",
        order_number: "ORD-PEND",
        trade_type: "SELL",
        asset_amount: "30",
        total_price_htg: "4200",
        order_status: "PENDING",
        order_created_at: "2026-01-02T10:00:00Z",
      },
      {
        id: "3",
        order_number: "ORD-CANC",
        trade_type: "SELL",
        asset_amount: "20",
        total_price_htg: "3000",
        order_status: "CANCELLED",
        order_created_at: "2026-01-02T11:00:00Z",
      },
      {
        id: "4",
        order_number: "ORD-DISP",
        trade_type: "SELL",
        asset_amount: "10",
        total_price_htg: "1500",
        order_status: "IN_APPEAL",
        order_created_at: "2026-01-02T12:00:00Z",
      },
      {
        id: "5",
        order_number: "ORD-PEND-BUY",
        trade_type: "BUY",
        asset_amount: "50",
        total_price_htg: "6550",
        order_status: "BUYER_PAYED",
        order_created_at: "2026-01-02T13:00:00Z",
      },
    ];

    const res = evaluateWeightedAverageInventory(orders);

    expect(Number(res.grossProfitHtg)).toBe(0);
    expect(Number(res.reservedUsdt)).toBeCloseTo(40, 6); // 30 pending + 10 in appeal
    expect(Number(res.availableUsdt)).toBeCloseTo(60, 6); // 100 - 40
    expect(Number(res.pendingCapitalHtg)).toBeCloseTo(6550, 6);
    expect(res.completedCount).toBe(1);
    expect(res.pendingCount).toBe(2);
    expect(res.cancelledCount).toBe(1);
    expect(res.disputedCount).toBe(1);
  });

  it("detects negative inventory unless covered by opening balance", () => {
    const sellOnly: WeightedAverageOrderInput[] = [
      {
        id: "1",
        order_number: "ORD-NEG",
        trade_type: "SELL",
        asset_amount: "25",
        total_price_htg: "3500",
        order_status: "COMPLETED",
        order_created_at: "2026-01-01T10:00:00Z",
      },
    ];

    const withoutOpening = evaluateWeightedAverageInventory(sellOnly);
    expect(withoutOpening.negativeInventoryDetected).toBe(true);
    expect(withoutOpening.warnings.length).toBe(1);

    const withOpening = evaluateWeightedAverageInventory(sellOnly, {
      quantityUsdt: "100",
      averageCostHtg: "130",
    });
    expect(withOpening.negativeInventoryDetected).toBe(false);
    expect(Number(withOpening.availableUsdt)).toBeCloseTo(75, 6);
    expect(Number(withOpening.grossProfitHtg)).toBeCloseTo(250, 6);
  });

  it("applies exact profit and margin formulas using Decimal precision", () => {
    const res = calculateProfitAndMargin({
      saleRevenueHtg: "13800.00",
      inventoryCostHtg: "13000.00",
      expensesHtg: "150.00",
    });
    // Net = 13800 - 13000 - 150 = 650
    // Margin = (650 / 13000) * 100 = 5.0000%
    expect(Number(res.netProfitHtg)).toBeCloseTo(650, 6);
    expect(Number(res.profitMarginPct)).toBeCloseTo(5, 4);
  });

  it("converts non-HTG currencies with auditable rate and preserves native HTG", () => {
    const native = convertToHtg({
      amount: "13500",
      currency: "HTG",
      exchangeRateToHtg: "999",
    });
    expect(Number(native.totalHtg)).toBe(13500);
    expect(Number(native.unitRateUsed)).toBe(1);

    const usd = convertToHtg({
      amount: "100",
      currency: "USD",
      exchangeRateToHtg: "132.5",
    });
    expect(Number(usd.totalHtg)).toBeCloseTo(13250, 6);
    expect(Number(usd.unitRateUsed)).toBeCloseTo(132.5, 6);
  });

  it("validates balanced double-entry ledger transactions", () => {
    const balanced = validateBalancedEntries([
      { entry_side: "DEBIT", amount_htg: "5000.12" },
      { entry_side: "CREDIT", amount_htg: "5000.12" },
    ]);
    expect(balanced.balanced).toBe(true);

    const unbalanced = validateBalancedEntries([
      { entry_side: "DEBIT", amount_htg: "5000.12" },
      { entry_side: "CREDIT", amount_htg: "5000.00" },
    ]);
    expect(unbalanced.balanced).toBe(false);
  });
});
