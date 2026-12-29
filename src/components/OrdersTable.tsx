"use client";

import { useState } from "react";
import { CheckCircle2, Plus, RefreshCw, Search, AlertTriangle } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { formatDateTime, formatHTG, formatUSDT } from "@/lib/utils";

export interface EnrichedOrder {
  id: string;
  order_number: string;
  source: string;
  trade_type: "BUY" | "SELL";
  asset: string;
  original_fiat: string;
  asset_amount: string;
  original_total_price: string;
  original_unit_price: string;
  exchange_rate_to_htg: string;
  exchange_rate_source: string;
  total_price_htg: string;
  unit_price_htg: string;
  computed_cost_basis_htg?: string | null;
  computed_realized_profit_htg?: string | null;
  order_status: string;
  counterparty_nickname: string | null;
  payment_method_name: string | null;
  order_created_at: string;
  reconciled: boolean;
  negative_inventory_flag?: boolean;
}

export function OrdersTable({
  orders,
  onToggleReconcile,
}: {
  orders: EnrichedOrder[];
  onToggleReconcile?: (id: string, nextValue: boolean) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = orders.filter((o) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.order_number.toLowerCase().includes(q) ||
      (o.counterparty_nickname || "").toLowerCase().includes(q) ||
      o.original_fiat.toLowerCase().includes(q) ||
      o.order_status.toLowerCase().includes(q)
    );
  });

  async function handleReconcile(o: EnrichedOrder) {
    if (!onToggleReconcile) return;
    setBusyId(o.id);
    try {
      await onToggleReconcile(o.id, !o.reconciled);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="fintech-card overflow-hidden">
      <div className="p-4 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar orden, contraparte, moneda..."
            className="fintech-input w-full pl-9"
          />
        </div>
        <span className="text-xs text-slate-400">
          {filtered.length} operaciones
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800/80">
            <tr>
              <th className="px-4 py-3">Orden</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Cantidad</th>
              <th className="px-4 py-3 text-right">Monto Original</th>
              <th className="px-4 py-3 text-right">Tasa HTG</th>
              <th className="px-4 py-3 text-right">Total HTG</th>
              <th className="px-4 py-3 text-right">Ganancia Real.</th>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3 text-center">Conciliada</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-slate-500">
                  No se encontraron operaciones registradas.
                </td>
              </tr>
            ) : (
              filtered.map((o) => {
                const profit = o.computed_realized_profit_htg
                  ? Number(o.computed_realized_profit_htg)
                  : null;
                return (
                  <tr key={o.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-200 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {o.negative_inventory_flag && (
                          <span title="Inventario negativo detectado">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                          </span>
                        )}
                        {o.order_number}
                      </div>
                      {o.counterparty_nickname && (
                        <div className="text-[11px] font-sans text-slate-500">
                          {o.counterparty_nickname}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[11px] font-bold ${
                          o.trade_type === "BUY"
                            ? "bg-sky-500/15 text-sky-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {o.trade_type === "BUY" ? "COMPRA" : "VENTA"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.order_status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-slate-200">
                      {formatUSDT(o.asset_amount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-slate-300">
                      {Number(o.original_total_price).toFixed(2)} {o.original_fiat}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs text-slate-400">
                      {Number(o.exchange_rate_to_htg).toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap font-medium text-white">
                      {formatHTG(o.total_price_htg)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums whitespace-nowrap font-semibold ${
                        profit === null
                          ? "text-slate-500"
                          : profit >= 0
                            ? "text-emerald-400"
                            : "text-red-400"
                      }`}
                    >
                      {profit === null ? "—" : formatHTG(profit)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(o.order_created_at)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {onToggleReconcile ? (
                        <button
                          onClick={() => handleReconcile(o)}
                          disabled={busyId === o.id}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                            o.reconciled
                              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                              : "bg-slate-800/70 border-slate-700 text-slate-400 hover:text-white"
                          }`}
                        >
                          {busyId === o.id ? (
                            <RefreshCw className="h-3 w-3 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {o.reconciled ? "Sí" : "No"}
                        </button>
                      ) : o.reconciled ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 mx-auto" />
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ManualOrderModal({
  defaultType = "BUY",
  onClose,
  onCreated,
}: {
  defaultType?: "BUY" | "SELL";
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    order_number: `MAN-${Date.now()}`,
    trade_type: defaultType,
    original_fiat: "HTG",
    asset_amount: "",
    original_unit_price: "",
    exchange_rate_to_htg: "1",
    commission_asset_amount: "0",
    commission_fiat_htg: "0",
    order_status: "COMPLETED",
    counterparty_nickname: "",
    payment_method_name: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const computedTotal =
    form.asset_amount && form.original_unit_price
      ? (Number(form.asset_amount) * Number(form.original_unit_price)).toFixed(2)
      : "0.00";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          original_total_price: computedTotal,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "No se pudo guardar la orden.");
        return;
      }
      onCreated();
      onClose();
    } catch {
      setError("Error de red al guardar la operación.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="fintech-card w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Plus className="h-5 w-5 text-emerald-400" />
            Registrar Operación P2P
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-sm">
            Cerrar
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Número de orden</label>
              <input
                className="fintech-input w-full"
                required
                value={form.order_number}
                onChange={(e) => setForm({ ...form, order_number: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Tipo</label>
              <select
                className="fintech-input w-full"
                value={form.trade_type}
                onChange={(e) =>
                  setForm({ ...form, trade_type: e.target.value as "BUY" | "SELL" })
                }
              >
                <option value="BUY">COMPRA (BUY)</option>
                <option value="SELL">VENTA (SELL)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Cantidad USDT</label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                required
                className="fintech-input w-full"
                value={form.asset_amount}
                onChange={(e) => setForm({ ...form, asset_amount: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Precio Unitario</label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                required
                className="fintech-input w-full"
                value={form.original_unit_price}
                onChange={(e) =>
                  setForm({ ...form, original_unit_price: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Moneda Fiat</label>
              <input
                className="fintech-input w-full uppercase"
                required
                value={form.original_fiat}
                onChange={(e) =>
                  setForm({ ...form, original_fiat: e.target.value.toUpperCase() })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Tasa a HTG {form.original_fiat === "HTG" && "(Nativo = 1)"}
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                disabled={form.original_fiat === "HTG"}
                className="fintech-input w-full"
                value={form.original_fiat === "HTG" ? "1" : form.exchange_rate_to_htg}
                onChange={(e) =>
                  setForm({ ...form, exchange_rate_to_htg: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Estado</label>
              <select
                className="fintech-input w-full"
                value={form.order_status}
                onChange={(e) => setForm({ ...form, order_status: e.target.value })}
              >
                <option value="COMPLETED">Completada</option>
                <option value="PENDING">Pendiente</option>
                <option value="BUYER_PAYED">Pagado por comprador</option>
                <option value="IN_APPEAL">En disputa</option>
                <option value="CANCELLED">Cancelada</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">Total calculado ({form.original_fiat}):</span>
            <span className="font-bold text-emerald-400 tabular-nums">{computedTotal}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Contraparte (opcional)</label>
              <input
                className="fintech-input w-full"
                value={form.counterparty_nickname}
                onChange={(e) =>
                  setForm({ ...form, counterparty_nickname: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Método de pago (opcional)</label>
              <input
                className="fintech-input w-full"
                placeholder="MonCash, NatCash, Banco..."
                value={form.payment_method_name}
                onChange={(e) =>
                  setForm({ ...form, payment_method_name: e.target.value })
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="fintech-btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="fintech-btn-primary">
              {saving ? "Guardando..." : "Guardar Operación"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
