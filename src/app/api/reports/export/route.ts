import Decimal from "decimal.js";
import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { evaluateWeightedAverageInventory } from "@/lib/financial-engine";
import {
  generateCsvContent,
  generateExcelBuffer,
  generatePdfBuffer,
  type ReportExportRow,
  type ReportSummaryExport,
} from "@/lib/exports";
import type { Expense, P2POrder } from "@/lib/types";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser("reports-export", 20);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const format = (request.nextUrl.searchParams.get("format") || "csv").toLowerCase();
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");

  let ordersQuery = supabase
    .from("p2p_orders")
    .select("*")
    .eq("user_id", user.id)
    .order("order_created_at", { ascending: true });

  let expQuery = supabase
    .from("expenses")
    .select("*")
    .eq("user_id", user.id)
    .order("expense_date", { ascending: true });

  if (from) {
    ordersQuery = ordersQuery.gte("order_created_at", `${from}T00:00:00.000Z`);
    expQuery = expQuery.gte("expense_date", `${from}T00:00:00.000Z`);
  }
  if (to) {
    ordersQuery = ordersQuery.lte("order_created_at", `${to}T23:59:59.999Z`);
    expQuery = expQuery.lte("expense_date", `${to}T23:59:59.999Z`);
  }

  const [ordersRes, expRes] = await Promise.all([ordersQuery, expQuery]);
  const orders = (ordersRes.data ?? []) as P2POrder[];
  const expenses = (expRes.data ?? []) as Expense[];

  const evaluation = evaluateWeightedAverageInventory(orders);
  const evalById = new Map(evaluation.evaluatedOrders.map((e) => [e.id, e]));

  const totalExp = expenses.reduce(
    (s, e) => s.plus(new Decimal(e.amount_htg || 0)),
    new Decimal(0)
  );
  const netProfit = new Decimal(evaluation.grossProfitHtg).minus(totalExp);
  const totalCostBasis = evaluation.evaluatedOrders.reduce((s, o) => {
    if (o.trade_type === "SELL" && o.status === "COMPLETED" && o.costBasisHtg) {
      return s.plus(o.costBasisHtg);
    }
    return s;
  }, new Decimal(0));
  const margin = totalCostBasis.gt(0)
    ? netProfit.div(totalCostBasis).mul(100)
    : new Decimal(0);

  const summary: ReportSummaryExport = {
    periodLabel: from && to ? `${from} a ${to}` : "Histórico completo",
    totalPurchasesHtg: new Decimal(evaluation.totalPurchasesHtg).toFixed(2),
    totalSalesHtg: new Decimal(evaluation.totalSalesHtg).toFixed(2),
    totalUsdtTraded: new Decimal(evaluation.totalAcquiredUsdt)
      .plus(evaluation.totalSoldUsdt)
      .toFixed(4),
    totalVolumeHtg: new Decimal(evaluation.totalPurchasesHtg)
      .plus(evaluation.totalSalesHtg)
      .toFixed(2),
    grossProfitHtg: new Decimal(evaluation.grossProfitHtg).toFixed(2),
    expensesHtg: totalExp.toFixed(2),
    netProfitHtg: netProfit.toFixed(2),
    avgBuyPriceHtg: new Decimal(evaluation.avgPurchasePriceHtg).toFixed(2),
    avgSalePriceHtg: new Decimal(evaluation.avgSalePriceHtg).toFixed(2),
    profitMarginPct: margin.toFixed(2),
  };

  const rows: ReportExportRow[] = orders.map((o) => {
    const ev = evalById.get(o.id);
    return {
      order_number: o.order_number,
      date: o.order_created_at.slice(0, 10),
      trade_type: o.trade_type,
      status: o.order_status,
      asset: o.asset,
      asset_amount: new Decimal(o.asset_amount).toFixed(4),
      original_fiat: o.original_fiat,
      original_total_price: new Decimal(o.original_total_price).toFixed(2),
      exchange_rate_to_htg: new Decimal(o.exchange_rate_to_htg).toFixed(4),
      total_price_htg: new Decimal(o.total_price_htg).toFixed(2),
      unit_price_htg: new Decimal(o.unit_price_htg).toFixed(2),
      realized_profit_htg: ev?.realizedProfitHtg
        ? new Decimal(ev.realizedProfitHtg).toFixed(2)
        : "—",
    };
  });

  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "xlsx" || format === "excel") {
    const buf = await generateExcelBuffer(summary, rows);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="p2p-control-htg-${stamp}.xlsx"`,
      },
    });
  }

  if (format === "pdf") {
    const buf = generatePdfBuffer(summary, rows);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="p2p-control-htg-${stamp}.pdf"`,
      },
    });
  }

  const csv = generateCsvContent(rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="p2p-control-htg-${stamp}.csv"`,
    },
  });
}
