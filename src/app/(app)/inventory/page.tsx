"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Package, TrendingUp, Lock } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { formatHTG, formatUSDT } from "@/lib/utils";

interface InventoryState {
  totalAcquiredUsdt: string;
  totalSoldUsdt: string;
  availableUsdt: string;
  reservedUsdt: string;
  averageCostHtg: string;
  inventoryValuationHtg: string;
  negativeInventoryDetected: boolean;
  warnings: string[];
}

export default function InventoryPage() {
  const [inv, setInv] = useState<InventoryState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/orders", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => setInv(json.inventory ?? null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Inventario USDT</h1>
        <p className="text-sm text-slate-400">
          Contabilidad de inventario mediante método de Costo Promedio Ponderado (WAC)
        </p>
      </div>

      {inv?.warnings && inv.warnings.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/12 border border-amber-500/30 space-y-1">
          {inv.warnings.map((w, i) => (
            <p key={i} className="text-xs text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {w}
            </p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          label="Total USDT Adquirido"
          value={loading ? "—" : formatUSDT(inv?.totalAcquiredUsdt)}
          icon={Package}
          tone="info"
        />
        <StatCard
          label="Total USDT Vendido"
          value={loading ? "—" : formatUSDT(inv?.totalSoldUsdt)}
          icon={Package}
        />
        <StatCard
          label="USDT Disponible"
          value={loading ? "—" : formatUSDT(inv?.availableUsdt)}
          icon={Package}
          tone="positive"
        />
        <StatCard
          label="USDT Reservado (Pendientes)"
          value={loading ? "—" : formatUSDT(inv?.reservedUsdt)}
          icon={Lock}
          tone="warning"
        />
        <StatCard
          label="Costo Promedio Ponderado"
          value={loading ? "—" : `${formatHTG(inv?.averageCostHtg)} / USDT`}
          icon={TrendingUp}
        />
        <StatCard
          label="Valuación Total Inventario"
          value={loading ? "—" : formatHTG(inv?.inventoryValuationHtg)}
          sublabel="Separado del efectivo HTG disponible"
          icon={Package}
          tone="positive"
        />
      </div>

      <div className="fintech-card p-6 text-sm text-slate-300 space-y-2">
        <h2 className="font-semibold text-white">Fórmulas aplicadas por el motor financiero</h2>
        <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400">
          <li><strong>Costo Promedio (CMP):</strong> (Valor Inventario Actual + Costo Total Nueva Compra) ÷ (Cantidad Actual + Cantidad Comprada).</li>
          <li><strong>Ganancia Neta por Venta:</strong> Ingreso Venta − Costo Base Inventario − Gastos / Comisiones.</li>
          <li><strong>Margen de Ganancia (%):</strong> (Ganancia Neta ÷ Costo Base Inventario) × 100.</li>
          <li>Las órdenes pendientes nunca se contabilizan como ganancia realizada y reservan el inventario correspondiente.</li>
        </ul>
      </div>
    </div>
  );
}
