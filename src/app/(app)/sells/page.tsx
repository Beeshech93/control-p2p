"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import {
  ManualOrderModal,
  OrdersTable,
  type EnrichedOrder,
} from "@/components/OrdersTable";
import { StatCard } from "@/components/StatCard";
import { formatHTG, formatUSDT } from "@/lib/utils";
import Decimal from "decimal.js";

export default function SellsPage() {
  const [orders, setOrders] = useState<EnrichedOrder[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    const res = await fetch("/api/orders?tradeType=SELL", { cache: "no-store" });
    const json = await res.json();
    setOrders(json.orders ?? []);
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const completed = orders.filter((o) => o.order_status === "COMPLETED");
  const totalUsdt = completed.reduce((s, o) => s.plus(o.asset_amount), new Decimal(0));
  const totalHtg = completed.reduce((s, o) => s.plus(o.total_price_htg), new Decimal(0));
  const totalProfit = completed.reduce(
    (s, o) => s.plus(o.computed_realized_profit_htg || 0),
    new Decimal(0)
  );

  async function handleToggleReconcile(id: string, nextValue: boolean) {
    await fetch(`/api/orders/${id}/reconcile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reconciled: nextValue }),
    });
    await loadOrders();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ArrowUpRight className="h-6 w-6 text-emerald-400" />
            Operaciones VENTA (SELL)
          </h1>
          <p className="text-sm text-slate-400">
            Ingresos por venta y ganancia realizada sobre el costo promedio ponderado
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="fintech-btn-primary inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" />
          Registrar Venta
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="USDT Vendido" value={formatUSDT(totalUsdt.toFixed(4))} />
        <StatCard label="Ingresos Totales (HTG)" value={formatHTG(totalHtg.toFixed(2))} tone="info" />
        <StatCard
          label="Ganancia Realizada"
          value={formatHTG(totalProfit.toFixed(2))}
          tone={totalProfit.gte(0) ? "positive" : "negative"}
        />
      </div>

      <OrdersTable orders={orders} onToggleReconcile={handleToggleReconcile} />

      {modalOpen && (
        <ManualOrderModal
          defaultType="SELL"
          onClose={() => setModalOpen(false)}
          onCreated={loadOrders}
        />
      )}
    </div>
  );
}
