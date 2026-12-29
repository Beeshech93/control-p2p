import Decimal from "decimal.js";
import type {
  CapitalAccount,
  DailySeriesPoint,
  DashboardMetrics,
  Expense,
  MonthlySeriesPoint,
  OrderStatus,
  P2POrder,
} from "./types";

// High-precision decimal configuration for financial accounting
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export const PENDING_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "PENDING",
  "TRADING",
  "BUYER_PAYED",
  "DISTRIBUTING",
]);

export const CANCELLED_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "CANCELLED",
  "CANCELLED_BY_SYSTEM",
]);

export const DISPUTED_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "IN_APPEAL",
]);

export interface WeightedAverageOrderInput {
  id: string;
  order_number: string;
  trade_type: "BUY" | "SELL";
  asset_amount: string | number;
  total_price_htg: string | number;
  commission_asset_amount?: string | number;
  commission_fiat_htg?: string | number;
  order_status: OrderStatus;
  order_created_at: string;
  order_completed_at?: string | null;
}

export interface EvaluatedOrderResult {
  id: string;
  order_number: string;
  trade_type: "BUY" | "SELL";
  status: OrderStatus;
  netAssetQuantity: string;
  grossAmountHtg: string;
  commissionHtg: string;
  costBasisHtg: string | null;
  realizedProfitHtg: string | null;
  avgCostAfterOrderHtg: string;
  inventoryAfterOrderUsdt: string;
  negativeInventoryDetected: boolean;
}

export interface InventoryEvaluationResult {
  totalAcquiredUsdt: string;
  totalSoldUsdt: string;
  availableUsdt: string;
  reservedUsdt: string;
  averageCostHtg: string;
  inventoryValuationHtg: string;
  totalPurchasesHtg: string;
  totalSalesHtg: string;
  avgPurchasePriceHtg: string;
  avgSalePriceHtg: string;
  grossProfitHtg: string;
  totalFeesHtg: string;
  pendingCapitalHtg: string;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  disputedCount: number;
  negativeInventoryDetected: boolean;
  warnings: string[];
  evaluatedOrders: EvaluatedOrderResult[];
}

export interface OpeningInventory {
  quantityUsdt: string | number;
  averageCostHtg: string | number;
}

/**
 * Evaluates P2P orders chronologically using the Weighted-Average Cost (WAC) method.
 *
 * Rules enforced:
 * 1. Only COMPLETED orders modify realized inventory, cost basis, and realized profit.
 * 2. PENDING/TRADING/BUYER_PAYED/DISTRIBUTING orders reserve USDT (for SELL) or commit HTG (for BUY)
 *    and are NEVER counted as realized profit.
 * 3. CANCELLED and CANCELLED_BY_SYSTEM orders have zero financial impact.
 * 4. IN_APPEAL orders are tracked separately as disputed and not realized.
 * 5. Negative inventory triggers a strict warning unless covered by an opening balance.
 * 6. All math uses Decimal.js (no floating point arithmetic).
 */
export function evaluateWeightedAverageInventory(
  orders: WeightedAverageOrderInput[],
  opening?: OpeningInventory
): InventoryEvaluationResult {
  let inventoryQty = new Decimal(opening?.quantityUsdt ?? 0);
  let avgCost = new Decimal(opening?.averageCostHtg ?? 0);
  let totalCostPool = inventoryQty.mul(avgCost);

  let totalAcquiredUsdt = inventoryQty;
  let totalSoldUsdt = new Decimal(0);
  let reservedUsdt = new Decimal(0);
  let totalPurchasesHtg = totalCostPool;
  let totalSalesHtg = new Decimal(0);
  let grossProfitHtg = new Decimal(0);
  let totalFeesHtg = new Decimal(0);
  let pendingCapitalHtg = new Decimal(0);

  let completedCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;
  let disputedCount = 0;
  let negativeInventoryDetected = false;
  const warnings: string[] = [];

  // Sort chronologically by completion or creation timestamp, deterministic tie-breaker by order_number
  const sorted = [...orders].sort((a, b) => {
    const tA = new Date(a.order_completed_at || a.order_created_at).getTime();
    const tB = new Date(b.order_completed_at || b.order_created_at).getTime();
    if (tA !== tB) return tA - tB;
    return a.order_number.localeCompare(b.order_number);
  });

  const evaluatedOrders: EvaluatedOrderResult[] = [];

  for (const order of sorted) {
    const qty = new Decimal(order.asset_amount);
    const totalHtg = new Decimal(order.total_price_htg);
    const commAsset = new Decimal(order.commission_asset_amount ?? 0);
    const commFiatHtg = new Decimal(order.commission_fiat_htg ?? 0);

    if (CANCELLED_STATUSES.has(order.order_status)) {
      cancelledCount += 1;
      evaluatedOrders.push({
        id: order.id,
        order_number: order.order_number,
        trade_type: order.trade_type,
        status: order.order_status,
        netAssetQuantity: "0.00000000",
        grossAmountHtg: totalHtg.toFixed(8),
        commissionHtg: "0.00000000",
        costBasisHtg: null,
        realizedProfitHtg: null,
        avgCostAfterOrderHtg: avgCost.toFixed(8),
        inventoryAfterOrderUsdt: inventoryQty.toFixed(8),
        negativeInventoryDetected: false,
      });
      continue;
    }

    if (DISPUTED_STATUSES.has(order.order_status)) {
      disputedCount += 1;
      if (order.trade_type === "SELL") {
        reservedUsdt = reservedUsdt.plus(qty);
      } else {
        pendingCapitalHtg = pendingCapitalHtg.plus(totalHtg);
      }
      evaluatedOrders.push({
        id: order.id,
        order_number: order.order_number,
        trade_type: order.trade_type,
        status: order.order_status,
        netAssetQuantity: qty.toFixed(8),
        grossAmountHtg: totalHtg.toFixed(8),
        commissionHtg: commFiatHtg.toFixed(8),
        costBasisHtg: null,
        realizedProfitHtg: null,
        avgCostAfterOrderHtg: avgCost.toFixed(8),
        inventoryAfterOrderUsdt: inventoryQty.toFixed(8),
        negativeInventoryDetected: false,
      });
      continue;
    }

    if (PENDING_STATUSES.has(order.order_status)) {
      pendingCount += 1;
      if (order.trade_type === "SELL") {
        reservedUsdt = reservedUsdt.plus(qty);
      } else {
        pendingCapitalHtg = pendingCapitalHtg.plus(totalHtg);
      }
      evaluatedOrders.push({
        id: order.id,
        order_number: order.order_number,
        trade_type: order.trade_type,
        status: order.order_status,
        netAssetQuantity: qty.toFixed(8),
        grossAmountHtg: totalHtg.toFixed(8),
        commissionHtg: commFiatHtg.toFixed(8),
        costBasisHtg: null,
        realizedProfitHtg: null,
        avgCostAfterOrderHtg: avgCost.toFixed(8),
        inventoryAfterOrderUsdt: inventoryQty.toFixed(8),
        negativeInventoryDetected: false,
      });
      continue;
    }

    // COMPLETED order
    completedCount += 1;
    let orderNegative = false;

    if (order.trade_type === "BUY") {
      // Net USDT received after any asset-denominated commission
      const netQty = Decimal.max(0, qty.minus(commAsset));
      const totalAcquisitionCost = totalHtg.plus(commFiatHtg);

      inventoryQty = inventoryQty.plus(netQty);
      totalCostPool = totalCostPool.plus(totalAcquisitionCost);
      avgCost = inventoryQty.gt(0) ? totalCostPool.div(inventoryQty) : new Decimal(0);

      totalAcquiredUsdt = totalAcquiredUsdt.plus(netQty);
      totalPurchasesHtg = totalPurchasesHtg.plus(totalAcquisitionCost);
      totalFeesHtg = totalFeesHtg.plus(commFiatHtg);

      evaluatedOrders.push({
        id: order.id,
        order_number: order.order_number,
        trade_type: "BUY",
        status: order.order_status,
        netAssetQuantity: netQty.toFixed(8),
        grossAmountHtg: totalHtg.toFixed(8),
        commissionHtg: commFiatHtg.toFixed(8),
        costBasisHtg: totalAcquisitionCost.toFixed(8),
        realizedProfitHtg: null,
        avgCostAfterOrderHtg: avgCost.toFixed(8),
        inventoryAfterOrderUsdt: inventoryQty.toFixed(8),
        negativeInventoryDetected: false,
      });
    } else {
      // SELL order
      const outgoingQty = qty.plus(commAsset);
      const costBasis = outgoingQty.mul(avgCost);
      const netProceeds = totalHtg.minus(commFiatHtg);
      const profit = netProceeds.minus(costBasis);

      inventoryQty = inventoryQty.minus(outgoingQty);
      if (inventoryQty.lt(0)) {
        orderNegative = true;
        negativeInventoryDetected = true;
        warnings.push(
          `Inventario USDT negativo detectado en la orden ${order.order_number} (${inventoryQty.toFixed(4)} USDT). Registra un saldo inicial o ajuste reconciliado.`
        );
      }

      totalCostPool = inventoryQty.gt(0) ? inventoryQty.mul(avgCost) : new Decimal(0);
      totalSoldUsdt = totalSoldUsdt.plus(outgoingQty);
      totalSalesHtg = totalSalesHtg.plus(totalHtg);
      grossProfitHtg = grossProfitHtg.plus(profit);
      totalFeesHtg = totalFeesHtg.plus(commFiatHtg);

      evaluatedOrders.push({
        id: order.id,
        order_number: order.order_number,
        trade_type: "SELL",
        status: order.order_status,
        netAssetQuantity: outgoingQty.toFixed(8),
        grossAmountHtg: totalHtg.toFixed(8),
        commissionHtg: commFiatHtg.toFixed(8),
        costBasisHtg: costBasis.toFixed(8),
        realizedProfitHtg: profit.toFixed(8),
        avgCostAfterOrderHtg: avgCost.toFixed(8),
        inventoryAfterOrderUsdt: inventoryQty.toFixed(8),
        negativeInventoryDetected: orderNegative,
      });
    }
  }

  const availableUsdt = Decimal.max(0, inventoryQty.minus(reservedUsdt));
  const inventoryValuationHtg = Decimal.max(0, inventoryQty).mul(avgCost);
  const avgPurchasePriceHtg = totalAcquiredUsdt.gt(0)
    ? totalPurchasesHtg.div(totalAcquiredUsdt)
    : new Decimal(0);
  const avgSalePriceHtg = totalSoldUsdt.gt(0)
    ? totalSalesHtg.div(totalSoldUsdt)
    : new Decimal(0);

  return {
    totalAcquiredUsdt: totalAcquiredUsdt.toFixed(8),
    totalSoldUsdt: totalSoldUsdt.toFixed(8),
    availableUsdt: availableUsdt.toFixed(8),
    reservedUsdt: reservedUsdt.toFixed(8),
    averageCostHtg: avgCost.toFixed(8),
    inventoryValuationHtg: inventoryValuationHtg.toFixed(8),
    totalPurchasesHtg: totalPurchasesHtg.toFixed(8),
    totalSalesHtg: totalSalesHtg.toFixed(8),
    avgPurchasePriceHtg: avgPurchasePriceHtg.toFixed(8),
    avgSalePriceHtg: avgSalePriceHtg.toFixed(8),
    grossProfitHtg: grossProfitHtg.toFixed(8),
    totalFeesHtg: totalFeesHtg.toFixed(8),
    pendingCapitalHtg: pendingCapitalHtg.toFixed(8),
    completedCount,
    pendingCount,
    cancelledCount,
    disputedCount,
    negativeInventoryDetected,
    warnings,
    evaluatedOrders,
  };
}

/**
 * Computes net profit and profit margin strictly from formula:
 * Net Profit = Sale Revenue - Inventory Cost - Expenses
 * Profit Margin = (Net Profit / Inventory Cost) * 100
 */
export function calculateProfitAndMargin(params: {
  saleRevenueHtg: string | number;
  inventoryCostHtg: string | number;
  expensesHtg: string | number;
}): { netProfitHtg: string; profitMarginPct: string } {
  const revenue = new Decimal(params.saleRevenueHtg);
  const cost = new Decimal(params.inventoryCostHtg);
  const expenses = new Decimal(params.expensesHtg);

  const netProfit = revenue.minus(cost).minus(expenses);
  const margin = cost.gt(0) ? netProfit.div(cost).mul(100) : new Decimal(0);

  return {
    netProfitHtg: netProfit.toFixed(8),
    profitMarginPct: margin.toFixed(4),
  };
}

/**
 * Converts an original fiat transaction amount to HTG using an explicit auditable rate.
 */
export function convertToHtg(params: {
  amount: string | number;
  currency: string;
  exchangeRateToHtg: string | number;
}): { totalHtg: string; unitRateUsed: string } {
  const amount = new Decimal(params.amount);
  const rate =
    params.currency.toUpperCase() === "HTG"
      ? new Decimal(1)
      : new Decimal(params.exchangeRateToHtg);

  if (rate.lte(0)) {
    throw new Error("La tasa de cambio a HTG debe ser mayor que cero.");
  }

  return {
    totalHtg: amount.mul(rate).toFixed(8),
    unitRateUsed: rate.toFixed(8),
  };
}

/**
 * Validates that a double-entry ledger transaction is perfectly balanced (Debits == Credits).
 */
export function validateBalancedEntries(
  entries: Array<{ entry_side: "DEBIT" | "CREDIT"; amount_htg: string | number }>
): { balanced: boolean; totalDebit: string; totalCredit: string; difference: string } {
  let totalDebit = new Decimal(0);
  let totalCredit = new Decimal(0);

  for (const entry of entries) {
    const amount = new Decimal(entry.amount_htg);
    if (amount.lt(0)) {
      throw new Error("Los montos del libro mayor no pueden ser negativos.");
    }
    if (entry.entry_side === "DEBIT") {
      totalDebit = totalDebit.plus(amount);
    } else {
      totalCredit = totalCredit.plus(amount);
    }
  }

  const diff = totalDebit.minus(totalCredit).abs();
  return {
    balanced: diff.lte(new Decimal("0.00000001")),
    totalDebit: totalDebit.toFixed(8),
    totalCredit: totalCredit.toFixed(8),
    difference: diff.toFixed(8),
  };
}

/**
 * Computes complete real-time DashboardMetrics from database records.
 * Never invents or simulates data when records are empty.
 */
export function computeDashboardMetrics(params: {
  orders: P2POrder[];
  expenses: Expense[];
  accounts: CapitalAccount[];
}): DashboardMetrics {
  const { orders, expenses, accounts } = params;

  const cashAccounts = accounts.filter((a) => a.account_type === "CASH_HTG");
  const bankAccounts = accounts.filter((a) => a.account_type === "BANK_HTG");

  const cashHtg = cashAccounts.reduce(
    (sum, a) => sum.plus(new Decimal(a.current_balance || 0)),
    new Decimal(0)
  );
  const bankHtg = bankAccounts.reduce(
    (sum, a) => sum.plus(new Decimal(a.current_balance || 0)),
    new Decimal(0)
  );
  const availableHtg = cashHtg.plus(bankHtg);

  const evaluation = evaluateWeightedAverageInventory(orders);

  const recordedExpenses = expenses.reduce(
    (sum, e) => sum.plus(new Decimal(e.amount_htg || 0)),
    new Decimal(0)
  );
  const totalExpenses = recordedExpenses.plus(new Decimal(evaluation.totalFeesHtg));

  const grossProfit = new Decimal(evaluation.grossProfitHtg);
  const netProfit = grossProfit.minus(recordedExpenses);

  // Sum cost basis across completed SELL orders for accurate margin
  const totalSoldCostBasis = evaluation.evaluatedOrders.reduce((sum, o) => {
    if (o.trade_type === "SELL" && o.status === "COMPLETED" && o.costBasisHtg) {
      return sum.plus(new Decimal(o.costBasisHtg));
    }
    return sum;
  }, new Decimal(0));

  const profitMarginPct = totalSoldCostBasis.gt(0)
    ? netProfit.div(totalSoldCostBasis).mul(100)
    : new Decimal(0);

  const inventoryVal = new Decimal(evaluation.inventoryValuationHtg);
  const totalCapital = availableHtg.plus(inventoryVal);

  // Build daily and monthly time series from actual orders & expenses
  const dailyMap = new Map<
    string,
    {
      buyHtg: Decimal;
      sellHtg: Decimal;
      buyUsdt: Decimal;
      sellUsdt: Decimal;
      grossProfitHtg: Decimal;
      expensesHtg: Decimal;
      txCount: number;
    }
  >();

  const evalById = new Map(evaluation.evaluatedOrders.map((e) => [e.id, e]));

  for (const order of orders) {
    if (order.order_status !== "COMPLETED") continue;
    const dateKey = (order.order_completed_at || order.order_created_at).slice(0, 10);
    const bucket = dailyMap.get(dateKey) ?? {
      buyHtg: new Decimal(0),
      sellHtg: new Decimal(0),
      buyUsdt: new Decimal(0),
      sellUsdt: new Decimal(0),
      grossProfitHtg: new Decimal(0),
      expensesHtg: new Decimal(0),
      txCount: 0,
    };

    if (order.trade_type === "BUY") {
      bucket.buyHtg = bucket.buyHtg.plus(order.total_price_htg);
      bucket.buyUsdt = bucket.buyUsdt.plus(order.asset_amount);
    } else {
      bucket.sellHtg = bucket.sellHtg.plus(order.total_price_htg);
      bucket.sellUsdt = bucket.sellUsdt.plus(order.asset_amount);
      const ev = evalById.get(order.id);
      if (ev?.realizedProfitHtg) {
        bucket.grossProfitHtg = bucket.grossProfitHtg.plus(ev.realizedProfitHtg);
      }
    }
    bucket.txCount += 1;
    dailyMap.set(dateKey, bucket);
  }

  for (const exp of expenses) {
    const dateKey = exp.expense_date.slice(0, 10);
    const bucket = dailyMap.get(dateKey) ?? {
      buyHtg: new Decimal(0),
      sellHtg: new Decimal(0),
      buyUsdt: new Decimal(0),
      sellUsdt: new Decimal(0),
      grossProfitHtg: new Decimal(0),
      expensesHtg: new Decimal(0),
      txCount: 0,
    };
    bucket.expensesHtg = bucket.expensesHtg.plus(exp.amount_htg);
    dailyMap.set(dateKey, bucket);
  }

  const sortedDates = [...dailyMap.keys()].sort();
  let cumulativeCapital = availableHtg.minus(netProfit).plus(inventoryVal);
  if (cumulativeCapital.lt(0)) cumulativeCapital = new Decimal(0);

  const dailySeries: DailySeriesPoint[] = sortedDates.map((date) => {
    const b = dailyMap.get(date)!;
    const net = b.grossProfitHtg.minus(b.expensesHtg);
    cumulativeCapital = cumulativeCapital.plus(net);
    return {
      date,
      buyHtg: Number(b.buyHtg.toFixed(2)),
      sellHtg: Number(b.sellHtg.toFixed(2)),
      buyUsdt: Number(b.buyUsdt.toFixed(4)),
      sellUsdt: Number(b.sellUsdt.toFixed(4)),
      grossProfitHtg: Number(b.grossProfitHtg.toFixed(2)),
      expensesHtg: Number(b.expensesHtg.toFixed(2)),
      netProfitHtg: Number(net.toFixed(2)),
      cumulativeCapitalHtg: Number(cumulativeCapital.toFixed(2)),
      txCount: b.txCount,
    };
  });

  const monthlyMap = new Map<
    string,
    { buyHtg: Decimal; sellHtg: Decimal; netProfitHtg: Decimal; expensesHtg: Decimal }
  >();
  for (const d of dailySeries) {
    const mKey = d.date.slice(0, 7);
    const mb = monthlyMap.get(mKey) ?? {
      buyHtg: new Decimal(0),
      sellHtg: new Decimal(0),
      netProfitHtg: new Decimal(0),
      expensesHtg: new Decimal(0),
    };
    mb.buyHtg = mb.buyHtg.plus(d.buyHtg);
    mb.sellHtg = mb.sellHtg.plus(d.sellHtg);
    mb.netProfitHtg = mb.netProfitHtg.plus(d.netProfitHtg);
    mb.expensesHtg = mb.expensesHtg.plus(d.expensesHtg);
    monthlyMap.set(mKey, mb);
  }

  const monthlySeries: MonthlySeriesPoint[] = [...monthlyMap.keys()]
    .sort()
    .map((month) => {
      const m = monthlyMap.get(month)!;
      return {
        month,
        buyHtg: Number(m.buyHtg.toFixed(2)),
        sellHtg: Number(m.sellHtg.toFixed(2)),
        netProfitHtg: Number(m.netProfitHtg.toFixed(2)),
        expensesHtg: Number(m.expensesHtg.toFixed(2)),
        volumeHtg: Number(m.buyHtg.plus(m.sellHtg).toFixed(2)),
      };
    });

  return {
    totalCapitalHtg: totalCapital.toFixed(2),
    availableHtg: availableHtg.toFixed(2),
    bankHtg: bankHtg.toFixed(2),
    availableUsdt: evaluation.availableUsdt,
    reservedUsdt: evaluation.reservedUsdt,
    usdtInventoryValuationHtg: evaluation.inventoryValuationHtg,
    capitalInvestedHtg: evaluation.inventoryValuationHtg,
    pendingCapitalHtg: evaluation.pendingCapitalHtg,
    totalPurchasesHtg: evaluation.totalPurchasesHtg,
    totalSalesHtg: evaluation.totalSalesHtg,
    totalPurchasedUsdt: evaluation.totalAcquiredUsdt,
    totalSoldUsdt: evaluation.totalSoldUsdt,
    grossProfitHtg: evaluation.grossProfitHtg,
    netProfitHtg: netProfit.toFixed(2),
    totalExpensesHtg: totalExpenses.toFixed(2),
    avgPurchasePriceHtg: evaluation.avgPurchasePriceHtg,
    avgSalePriceHtg: evaluation.avgSalePriceHtg,
    profitMarginPct: profitMarginPct.toFixed(2),
    completedCount: evaluation.completedCount,
    pendingCount: evaluation.pendingCount,
    cancelledCount: evaluation.cancelledCount,
    disputedCount: evaluation.disputedCount,
    hasData:
      orders.length > 0 ||
      expenses.length > 0 ||
      accounts.some((a) => !new Decimal(a.current_balance || 0).isZero()),
    warnings: evaluation.warnings,
    dailySeries,
    monthlySeries,
  };
}
