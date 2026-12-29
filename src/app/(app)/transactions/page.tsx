"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import {
  ManualOrderModal,
  OrdersTable,
  type EnrichedOrder,
} from "@/components/OrdersTable";

export default function TransactionsPage() {
  const [orders, setOrders] = useState<EnrichedOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders?status=${encodeURIComponent(statusFilter)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      setOrders(json.orders ?? []);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Historial P2P</h1>
          <p className="text-sm text-slate-400">
            Todas las órdenes importadas desde Binance C2C y registros manuales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className="fintech-input text-xs"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Todos los estados</option>
            <option value="COMPLETED">Completadas</option>
            <option value="PENDING">Pendientes</option>
            <option value="BUYER_PAYED">Pagado por comprador</option>
            <option value="IN_APPEAL">En disputa</option>
            <option value="CANCELLED">Canceladas</option>
          </select>
          <button onClick={loadOrders} className="fintech-btn-secondary p-2" title="Recargar">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="fintech-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Nueva Operación
          </button>
        </div>
      </div>

      <OrdersTable orders={orders} onToggleReconcile={handleToggleReconcile} />

      {modalOpen && (
        <ManualOrderModal
          onClose={() => setModalOpen(false)}
          onCreated={loadOrders}
        />
      )}
    </div>
  );
}
