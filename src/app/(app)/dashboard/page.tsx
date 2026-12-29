"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Clock,
  DollarSign,
  Link2,
  Package,
  Percent,
  Receipt,
  RefreshCw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { DashboardCharts } from "@/components/DashboardCharts";
import { formatDateTime, formatHTG, formatPercent, formatUSDT } from "@/lib/utils";
import type { BinanceConnectionSafe, DashboardMetrics } from "@/lib/types";

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [connection, setConnection] = useState<BinanceConnectionSafe | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "No se pudo cargar el panel.");
        return;
      }
      setMetrics(json.metrics);
      setConnection(json.connection);
    } catch {
      setError("Error de conexión al cargar los datos financieros.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleQuickSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/binance/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Falló la sincronización con Binance.");
      }
      await loadDashboard();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Panel Financiero
          </h1>
          <p className="text-sm text-slate-400">
            Control real en HTG e inventario USDT · Costo promedio ponderado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {connection && <StatusBadge status={connection.status} />}
          <Link
            href="/calculator"
            className="fintech-btn-secondary inline-flex items-center gap-2"
          >
            <Calculator className="h-4 w-4 text-emerald-400" />
            Calculadora P2P
          </Link>
          <button
            onClick={handleQuickSync}
            disabled={syncing || !connection}
            className="fintech-btn-primary inline-flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Sincronizando..." : "Sincronizar Binance"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/12 border border-red-500/30 text-sm text-red-300 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {!connection && !loading && (
        <div className="fintech-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-emerald-500/25">
          <div className="flex items-center gap-3">
            <Link2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-white">
                Conecta tu cuenta Binance P2P (Solo lectura)
              </p>
              <p className="text-xs text-slate-400">
                No se muestran datos simulados. Conecta tu API o registra operaciones reales para comenzar.
              </p>
            </div>
          </div>
          <Link href="/binance" className="fintech-btn-secondary shrink-0 text-center">
            Configurar Binance
          </Link>
        </div>
      )}

      {metrics?.warnings && metrics.warnings.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
          {metrics.warnings.map((w, i) => (
            <p key={i} className="text-xs text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {w}
            </p>
          ))}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Capital Total (HTG)"
          value={loading ? "—" : formatHTG(metrics?.totalCapitalHtg)}
          sublabel="HTG disponible + valuación USDT"
          icon={Wallet}
          tone="positive"
        />
        <StatCard
          label="HTG Disponible"
          value={loading ? "—" : formatHTG(metrics?.availableHtg)}
          sublabel={`En bancos: ${formatHTG(metrics?.bankHtg)}`}
          icon={DollarSign}
          tone="info"
        />
        <StatCard
          label="USDT Disponible"
          value={loading ? "—" : formatUSDT(metrics?.availableUsdt)}
          sublabel={`Reservado: ${formatUSDT(metrics?.reservedUsdt)}`}
          icon={Package}
        />
        <StatCard
          label="Valuación Inventario"
          value={loading ? "—" : formatHTG(metrics?.usdtInventoryValuationHtg)}
          sublabel="Valorado al costo promedio"
          icon={Package}
        />
      </div>

      {/* Profitability & Operations KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Ganancia Neta"
          value={loading ? "—" : formatHTG(metrics?.netProfitHtg)}
          sublabel={`Bruta: ${formatHTG(metrics?.grossProfitHtg)}`}
          icon={TrendingUp}
          tone={Number(metrics?.netProfitHtg ?? 0) >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Margen de Ganancia"
          value={loading ? "—" : formatPercent(metrics?.profitMarginPct)}
          sublabel="Sobre costo de inventario vendido"
          icon={Percent}
          tone={Number(metrics?.profitMarginPct ?? 0) >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Total Compras"
          value={loading ? "—" : formatHTG(metrics?.totalPurchasesHtg)}
          sublabel={`Prom: ${formatHTG(metrics?.avgPurchasePriceHtg)} / USDT`}
          icon={ArrowDownLeft}
          tone="info"
        />
        <StatCard
          label="Total Ventas"
          value={loading ? "—" : formatHTG(metrics?.totalSalesHtg)}
          sublabel={`Prom: ${formatHTG(metrics?.avgSalePriceHtg)} / USDT`}
          icon={ArrowUpRight}
          tone="positive"
        />
      </div>

      {/* Secondary Operational Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Capital Comprometido"
          value={loading ? "—" : formatHTG(metrics?.pendingCapitalHtg)}
          sublabel="En órdenes pendientes"
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Gastos Totales"
          value={loading ? "—" : formatHTG(metrics?.totalExpensesHtg)}
          sublabel="Operativos + comisiones"
          icon={Receipt}
          tone="negative"
        />
        <StatCard
          label="Órdenes Completadas"
          value={loading ? "—" : String(metrics?.completedCount ?? 0)}
          sublabel={`Pendientes: ${metrics?.pendingCount ?? 0} · Canceladas: ${metrics?.cancelledCount ?? 0}`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Última Sincronización"
          value={connection?.last_sync_at ? formatDateTime(connection.last_sync_at) : "Sin sync"}
          sublabel={
            connection?.next_sync_at
              ? `Próxima: ${formatDateTime(connection.next_sync_at)}`
              : "Sincronización automática cada 15 min"
          }
          icon={RefreshCw}
        />
      </div>

      {/* Charts */}
      <DashboardCharts
        dailySeries={metrics?.dailySeries ?? []}
        monthlySeries={metrics?.monthlySeries ?? []}
      />
    </div>
  );
}
