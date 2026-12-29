"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import type { AuditLog } from "@/lib/types";

export default function SecurityPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/audit", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => setLogs(json.auditLogs ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-emerald-400" />
          Seguridad y Auditoría
        </h1>
        <p className="text-sm text-slate-400">
          Registro inmutable de eventos sensibles, cambios de configuración y sincronizaciones
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="fintech-card p-4 space-y-1">
          <p className="font-semibold text-emerald-400">Cifrado en Reposo</p>
          <p className="text-slate-400">Credenciales Binance cifradas con AES-256-GCM en servidor.</p>
        </div>
        <div className="fintech-card p-4 space-y-1">
          <p className="font-semibold text-emerald-400">Aislamiento RLS</p>
          <p className="text-slate-400">Row Level Security habilitado en las 11 tablas PostgreSQL.</p>
        </div>
        <div className="fintech-card p-4 space-y-1">
          <p className="font-semibold text-emerald-400">Solo Lectura</p>
          <p className="text-slate-400">Verificación automática de permisos API sin retiros ni trading.</p>
        </div>
      </div>

      <div className="fintech-card overflow-hidden">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-white">Registro de Auditoría</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/70 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Entidad</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Cargando auditoría...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Sin eventos registrados todavía.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                      {formatDateTime(l.created_at)}
                    </td>
                    <td className="px-4 py-3 font-mono text-emerald-400">{l.action}</td>
                    <td className="px-4 py-3 text-slate-300">{l.entity_type}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 max-w-md truncate">
                      {JSON.stringify(l.metadata)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
