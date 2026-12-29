"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, FileCode } from "lucide-react";

type RangePreset =
  | "today"
  | "yesterday"
  | "last7"
  | "last30"
  | "thisMonth"
  | "lastMonth"
  | "thisYear"
  | "custom";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function computeRange(preset: RangePreset): { from: string; to: string } {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  switch (preset) {
    case "today":
      return { from: isoDate(today), to: isoDate(today) };
    case "yesterday": {
      const y = new Date(today.getTime() - 86_400_000);
      return { from: isoDate(y), to: isoDate(y) };
    }
    case "last7": {
      const s = new Date(today.getTime() - 6 * 86_400_000);
      return { from: isoDate(s), to: isoDate(today) };
    }
    case "last30": {
      const s = new Date(today.getTime() - 29 * 86_400_000);
      return { from: isoDate(s), to: isoDate(today) };
    }
    case "thisMonth": {
      const s = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      return { from: isoDate(s), to: isoDate(today) };
    }
    case "lastMonth": {
      const s = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
      const e = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
      return { from: isoDate(s), to: isoDate(e) };
    }
    case "thisYear": {
      const s = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      return { from: isoDate(s), to: isoDate(today) };
    }
    default:
      return { from: "", to: "" };
  }
}

const PRESETS: Array<{ id: RangePreset; label: string }> = [
  { id: "today", label: "Hoy" },
  { id: "yesterday", label: "Ayer" },
  { id: "last7", label: "Últimos 7 días" },
  { id: "last30", label: "Últimos 30 días" },
  { id: "thisMonth", label: "Mes actual" },
  { id: "lastMonth", label: "Mes anterior" },
  { id: "thisYear", label: "Año actual" },
  { id: "custom", label: "Rango personalizado" },
];

export default function ReportsPage() {
  const initial = computeRange("last30");
  const [preset, setPreset] = useState<RangePreset>("last30");
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  function selectPreset(p: RangePreset) {
    setPreset(p);
    if (p !== "custom") {
      const r = computeRange(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  function exportUrl(format: "csv" | "xlsx" | "pdf") {
    const params = new URLSearchParams({ format });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    return `/api/reports/export?${params.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <FileSpreadsheet className="h-6 w-6 text-emerald-400" />
          Reportes y Exportación
        </h1>
        <p className="text-sm text-slate-400">
          Genera y descarga estados financieros en Excel (.xlsx), CSV y PDF desde la base de datos real
        </p>
      </div>

      <div className="fintech-card p-6 space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
            Período del reporte
          </label>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => selectPreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  preset === p.id
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                    : "bg-slate-900/70 border-slate-700/70 text-slate-400 hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Desde</label>
            <input
              type="date"
              className="fintech-input w-full"
              value={from}
              onChange={(e) => {
                setPreset("custom");
                setFrom(e.target.value);
              }}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Hasta</label>
            <input
              type="date"
              className="fintech-input w-full"
              value={to}
              onChange={(e) => {
                setPreset("custom");
                setTo(e.target.value);
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <a
            href={exportUrl("xlsx")}
            className="fintech-card p-5 hover:border-emerald-500/40 transition-colors flex items-center gap-4"
          >
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">Exportar Excel</p>
              <p className="text-xs text-slate-400">Resumen + operaciones (.xlsx)</p>
            </div>
            <Download className="h-4 w-4 text-slate-400" />
          </a>

          <a
            href={exportUrl("csv")}
            className="fintech-card p-5 hover:border-sky-500/40 transition-colors flex items-center gap-4"
          >
            <div className="h-10 w-10 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <FileCode className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">Exportar CSV</p>
              <p className="text-xs text-slate-400">Compatible UTF-8 (.csv)</p>
            </div>
            <Download className="h-4 w-4 text-slate-400" />
          </a>

          <a
            href={exportUrl("pdf")}
            className="fintech-card p-5 hover:border-red-500/40 transition-colors flex items-center gap-4"
          >
            <div className="h-10 w-10 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">Exportar PDF</p>
              <p className="text-xs text-slate-400">Reporte ejecutivo (.pdf)</p>
            </div>
            <Download className="h-4 w-4 text-slate-400" />
          </a>
        </div>
      </div>
    </div>
  );
}
