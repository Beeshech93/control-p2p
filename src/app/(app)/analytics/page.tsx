"use client";

import { useEffect, useState } from "react";
import { BarChart3, Percent, TrendingUp } from "lucide-react";
import { DashboardCharts } from "@/components/DashboardCharts";
import { StatCard } from "@/components/StatCard";
import { formatHTG, formatPercent } from "@/lib/utils";
import type { DashboardMetrics } from "@/lib/types";

export default function AnalyticsPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => setMetrics(json.metrics ?? null))
      .finally(() => setLoading(false));
  }, []);

  const spread =
    metrics && Number(metrics.avgPurchasePriceHtg) > 0 && Number(metrics.avgSalePriceHtg) > 0
      ? Number(metrics.avgSalePriceHtg) - Number(metrics.avgPurchasePriceHtg)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-emerald-400" />
          Analítica Financiera
        </h1>
        <p className="text-sm text-slate-400">
          Indicadores de rentabilidad, spread promedio y evolución histórica en HTG
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Spread Promedio / USDT"
          value={loading ? "—" : formatHTG(spread)}
          sublabel="Venta prom. − Compra prom."
          icon={TrendingUp}
          tone={spread >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Margen Neto Realizado"
          value={loading ? "—" : formatPercent(metrics?.profitMarginPct)}
          icon={Percent}
          tone={Number(metrics?.profitMarginPct ?? 0) >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Volumen Total HTG"
          value={
            loading
              ? "—"
              : formatHTG(
                  Number(metrics?.totalPurchasesHtg ?? 0) +
                    Number(metrics?.totalSalesHtg ?? 0)
                )
          }
          icon={BarChart3}
          tone="info"
        />
        <StatCard
          label="Órdenes en Disputa"
          value={loading ? "—" : String(metrics?.disputedCount ?? 0)}
          tone={Number(metrics?.disputedCount ?? 0) > 0 ? "warning" : "default"}
        />
      </div>

      <DashboardCharts
        dailySeries={metrics?.dailySeries ?? []}
        monthlySeries={metrics?.monthlySeries ?? []}
      />
    </div>
  );
}
