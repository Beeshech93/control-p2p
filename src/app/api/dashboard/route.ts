import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/api-auth";
import { computeDashboardMetrics } from "@/lib/financial-engine";
import type { CapitalAccount, Expense, P2POrder } from "@/lib/types";

export async function GET() {
  const auth = await requireAuthenticatedUser("dashboard", 90);
  if (auth.errorResponse) return auth.errorResponse;
  const { supabase, user } = auth;

  const [ordersRes, expensesRes, accountsRes, connRes, syncLogsRes] =
    await Promise.all([
      supabase
        .from("p2p_orders")
        .select("*")
        .eq("user_id", user.id)
        .order("order_created_at", { ascending: false }),
      supabase
        .from("expenses")
        .select("*")
        .eq("user_id", user.id)
        .order("expense_date", { ascending: false }),
      supabase
        .from("capital_accounts")
        .select("*")
        .eq("user_id", user.id)
        .order("code", { ascending: true }),
      supabase
        .from("binance_connections_safe")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("sync_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(5),
    ]);

  if (ordersRes.error || expensesRes.error || accountsRes.error) {
    return NextResponse.json(
      { error: "Error al cargar los datos financieros de la base de datos." },
      { status: 500 }
    );
  }

  const metrics = computeDashboardMetrics({
    orders: (ordersRes.data ?? []) as P2POrder[],
    expenses: (expensesRes.data ?? []) as Expense[],
    accounts: (accountsRes.data ?? []) as CapitalAccount[],
  });

  return NextResponse.json({
    metrics,
    connection: connRes.data ?? null,
    recentSyncLogs: syncLogsRes.data ?? [],
  });
}
