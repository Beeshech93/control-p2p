import Decimal from "decimal.js";
import { NextResponse, type NextRequest } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { manualOrderSchema } from "@/lib/validation";
import {
  convertToHtg,
  evaluateWeightedAverageInventory,
} from "@/lib/financial-engine";
import type { P2POrder } from "@/lib/types";

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedUser("orders-get", 90);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const tradeType = request.nextUrl.searchParams.get("tradeType");
  const status = request.nextUrl.searchParams.get("status");

  let query = supabase
    .from("p2p_orders")
    .select("*")
    .eq("user_id", user.id)
    .order("order_created_at", { ascending: false });

  if (tradeType === "BUY" || tradeType === "SELL") {
    query = query.eq("trade_type", tradeType);
  }
  if (status && status !== "ALL") {
    query = query.eq("order_status", status);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const orders = (data ?? []) as P2POrder[];
  const evaluation = evaluateWeightedAverageInventory(orders);

  const evalById = new Map(evaluation.evaluatedOrders.map((e) => [e.id, e]));
  const enriched = orders.map((o) => {
    const ev = evalById.get(o.id);
    return {
      ...o,
      computed_cost_basis_htg: ev?.costBasisHtg ?? o.cost_basis_htg,
      computed_realized_profit_htg:
        ev?.realizedProfitHtg ?? o.realized_profit_htg,
      negative_inventory_flag: ev?.negativeInventoryDetected ?? false,
    };
  });

  return NextResponse.json({
    orders: enriched,
    inventory: {
      totalAcquiredUsdt: evaluation.totalAcquiredUsdt,
      totalSoldUsdt: evaluation.totalSoldUsdt,
      availableUsdt: evaluation.availableUsdt,
      reservedUsdt: evaluation.reservedUsdt,
      averageCostHtg: evaluation.averageCostHtg,
      inventoryValuationHtg: evaluation.inventoryValuationHtg,
      negativeInventoryDetected: evaluation.negativeInventoryDetected,
      warnings: evaluation.warnings,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedUser("orders-create", 30);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const body = await request.json().catch(() => null);
  const parsed = manualOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos de orden inválidos.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const fiat = input.original_fiat.toUpperCase();
  const totalConv = convertToHtg({
    amount: input.original_total_price,
    currency: fiat,
    exchangeRateToHtg: input.exchange_rate_to_htg,
  });
  const unitConv = convertToHtg({
    amount: input.original_unit_price,
    currency: fiat,
    exchangeRateToHtg: input.exchange_rate_to_htg,
  });

  const createdAt = input.order_created_at || new Date().toISOString();

  const { data: saved, error } = await supabase
    .from("p2p_orders")
    .insert({
      user_id: user.id,
      order_number: input.order_number,
      source: "MANUAL",
      trade_type: input.trade_type,
      asset: input.asset.toUpperCase(),
      original_fiat: fiat,
      asset_amount: new Decimal(input.asset_amount).toFixed(8),
      original_total_price: new Decimal(input.original_total_price).toFixed(8),
      original_unit_price: new Decimal(input.original_unit_price).toFixed(8),
      commission_asset_amount: new Decimal(
        input.commission_asset_amount
      ).toFixed(8),
      commission_fiat_htg: new Decimal(input.commission_fiat_htg).toFixed(8),
      exchange_rate_to_htg: totalConv.unitRateUsed,
      exchange_rate_source:
        fiat === "HTG" ? "NATIVE_HTG" : input.exchange_rate_source,
      total_price_htg: totalConv.totalHtg,
      unit_price_htg: unitConv.totalHtg,
      order_status: input.order_status,
      counterparty_nickname: input.counterparty_nickname ?? null,
      payment_method_name: input.payment_method_name ?? null,
      order_created_at: createdAt,
      order_completed_at: input.order_status === "COMPLETED" ? createdAt : null,
      notes: input.notes ?? null,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Ya existe una orden con ese número de orden." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("audit_logs").insert({
    user_id: user.id,
    action: "MANUAL_ORDER_CREATED",
    entity_type: "p2p_orders",
    entity_id: saved.id,
    metadata: {
      order_number: saved.order_number,
      trade_type: saved.trade_type,
      total_price_htg: saved.total_price_htg,
    },
  });

  return NextResponse.json({ order: saved }, { status: 201 });
}
