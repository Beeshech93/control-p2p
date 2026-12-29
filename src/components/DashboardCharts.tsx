"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailySeriesPoint, MonthlySeriesPoint } from "@/lib/types";

const tooltipStyle = {
  backgroundColor: "#0c1425",
  border: "1px solid rgba(148,163,184,0.22)",
  borderRadius: "10px",
  color: "#f8fafc",
  fontSize: "12px",
};

export function DashboardCharts({
  dailySeries,
  monthlySeries,
}: {
  dailySeries: DailySeriesPoint[];
  monthlySeries: MonthlySeriesPoint[];
}) {
  if (dailySeries.length === 0) {
    return (
      <div className="fintech-card p-8 text-center text-sm text-slate-400">
        Los gráficos financieros aparecerán automáticamente cuando existan
        órdenes completadas o movimientos registrados en tu base de datos.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Daily Profit Chart */}
      <div className="fintech-card p-5">
        <h3 className="text-sm font-semibold text-white mb-1">
          Ganancia Neta Diaria (HTG)
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Resultado realizado menos gastos operativos por día
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="netProfitHtg" name="Ganancia Neta (HTG)" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Capital Evolution Chart */}
      <div className="fintech-card p-5">
        <h3 className="text-sm font-semibold text-white mb-1">
          Evolución del Capital (HTG)
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Capital acumulado disponible más valuación USDT
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailySeries}>
              <defs>
                <linearGradient id="capGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="cumulativeCapitalHtg"
                name="Capital Acumulado (HTG)"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#capGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* BUY vs SELL Comparison */}
      <div className="fintech-card p-5">
        <h3 className="text-sm font-semibold text-white mb-1">
          Comparativa COMPRA vs VENTA (HTG)
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Flujo diario de compras y ventas completadas
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="buyHtg" name="Compras (HTG)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="sellHtg" name="Ventas (HTG)" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Profit & Volume Chart */}
      <div className="fintech-card p-5">
        <h3 className="text-sm font-semibold text-white mb-1">
          Ganancia y Volumen Mensual (HTG)
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Resumen mensual consolidado desde la base de datos
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="netProfitHtg" name="Ganancia Neta (HTG)" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expensesHtg" name="Gastos (HTG)" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
