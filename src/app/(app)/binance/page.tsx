"use client";

import { useEffect, useState } from "react";
import { KeyRound, Link2, RefreshCw, ShieldCheck, Trash2, AlertTriangle } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime } from "@/lib/utils";
import type { BinanceConnectionSafe, SyncLog } from "@/lib/types";

export default function BinanceConnectionPage() {
  const [connections, setConnections] = useState<BinanceConnectionSafe[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [label, setLabel] = useState("Cuenta Principal Binance");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lookbackDays, setLookbackDays] = useState(30);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [connRes, auditRes] = await Promise.all([
        fetch("/api/binance/connect"),
        fetch("/api/audit"),
      ]);
      const connJson = await connRes.json();
      const auditJson = await auditRes.json();
      setConnections(connJson.connections ?? []);
      setSyncLogs(auditJson.syncLogs ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/binance/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, apiKey, apiSecret }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Error al conectar." });
        return;
      }
      setApiKey("");
      setApiSecret("");
      setFeedback({
        type: "ok",
        text: "API Key de solo lectura verificada con Binance y guardada con cifrado AES-256-GCM.",
      });
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSync(connectionId: string) {
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/binance/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId, lookbackDays }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Error en sincronización." });
        await loadAll();
        return;
      }
      const r = json.result;
      setFeedback({
        type: "ok",
        text: `Sincronización exitosa: ${r.ordersFetched} obtenidas, ${r.ordersInserted} nuevas, ${r.ordersUpdated} actualizadas, ${r.ordersSkippedDuplicate} duplicadas omitidas.`,
      });
      await loadAll();
    } finally {
      setSyncing(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/binance/connect?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadAll();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Conexión Binance P2P</h1>
        <p className="text-sm text-slate-400">
          Endpoint oficial <code className="font-mono text-slate-300">GET /sapi/v1/c2c/orderMatch/listUserOrderHistory</code> · Solo lectura
        </p>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm border flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-300"
              : "bg-red-500/12 border-red-500/30 text-red-300"
          }`}
        >
          {feedback.type === "ok" ? (
            <ShieldCheck className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          {feedback.text}
        </div>
      )}

      {/* Info Box about Binance C2C API rules */}
      <div className="fintech-card p-5 border-sky-500/20 text-xs text-slate-300 space-y-1.5">
        <p className="font-semibold text-sky-400">Requisitos oficiales y límites de Binance C2C API</p>
        <ul className="list-disc pl-5 space-y-1 text-slate-400">
          <li>Crea una API Key con <strong>únicamente</strong> permiso de lectura (<em>Enable Reading</em>). Nunca habilites retiros, Spot/Margin, Futuros ni transferencias.</li>
          <li>Las credenciales se verifican en el servidor y se cifran con AES-256-GCM; nunca se devuelven al navegador.</li>
          <li>Binance limita las consultas a ventanas máximas de <strong>30 días</strong> y hasta <strong>6 meses</strong> de historial (el sistema divide automáticamente en ventanas).</li>
          <li>Si una orden viene en una moneda distinta a HTG (p. ej. USD/DOP), configura tu tasa de cambio en Contabilidad para una conversión auditable.</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Connect Form */}
        <form onSubmit={handleConnect} className="fintech-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            Vincular API Key de Solo Lectura
          </h2>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Etiqueta</label>
            <input
              className="fintech-input w-full"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Binance API Key</label>
            <input
              type="password"
              autoComplete="off"
              className="fintech-input w-full font-mono"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              required
              minLength={16}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Binance API Secret</label>
            <input
              type="password"
              autoComplete="off"
              className="fintech-input w-full font-mono"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              required
              minLength={16}
            />
          </div>

          <button type="submit" disabled={submitting} className="fintech-btn-primary w-full">
            {submitting ? "Verificando con Binance..." : "Verificar y Guardar Conexión"}
          </button>
        </form>

        {/* Active Connections */}
        <div className="fintech-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Link2 className="h-4 w-4 text-emerald-400" />
              Conexiones Configuradas
            </h2>
            <select
              className="fintech-input text-xs py-1.5"
              value={lookbackDays}
              onChange={(e) => setLookbackDays(Number(e.target.value))}
            >
              <option value={7}>Últimos 7 días</option>
              <option value={30}>Últimos 30 días</option>
              <option value={90}>Últimos 90 días</option>
              <option value={180}>Máx. 180 días</option>
            </select>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400">Cargando conexiones...</p>
          ) : connections.length === 0 ? (
            <p className="text-sm text-slate-500">
              No hay conexiones configuradas todavía.
            </p>
          ) : (
            <div className="space-y-3">
              {connections.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">{c.label}</p>
                      <p className="text-xs font-mono text-slate-400">
                        {c.api_key_fingerprint} · {c.is_read_only ? "Solo lectura" : "Verificar"}
                      </p>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="text-xs text-slate-400 space-y-0.5">
                    <p>Última sync: {formatDateTime(c.last_sync_at)}</p>
                    <p>Próxima sync: {formatDateTime(c.next_sync_at)}</p>
                    {c.last_error_message && (
                      <p className="text-red-400">Error: {c.last_error_message}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleSync(c.id)}
                      disabled={syncing}
                      className="fintech-btn-primary text-xs inline-flex items-center gap-1.5 py-1.5"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                      Sincronizar Ahora
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="fintech-btn-secondary text-xs text-red-400 hover:text-red-300 inline-flex items-center gap-1.5 py-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sync Logs */}
      <div className="fintech-card overflow-hidden">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-white">Historial de Sincronizaciones</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/70 text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Origen</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Obtenidas</th>
                <th className="px-4 py-3 text-right">Nuevas</th>
                <th className="px-4 py-3 text-right">Actualizadas</th>
                <th className="px-4 py-3 text-right">Duplicadas</th>
                <th className="px-4 py-3">Detalle / Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {syncLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Sin ejecuciones de sincronización registradas.
                  </td>
                </tr>
              ) : (
                syncLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-300">
                      {formatDateTime(log.started_at)}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{log.trigger_type}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{log.orders_fetched}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-400">{log.orders_inserted}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-sky-400">{log.orders_updated}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">{log.orders_skipped_duplicate}</td>
                    <td className="px-4 py-3 text-red-400 max-w-xs truncate">
                      {log.error_message || "—"}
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
