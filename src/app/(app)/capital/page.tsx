"use client";

import { useEffect, useState } from "react";
import { Wallet, ArrowRightLeft } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { formatDateTime, formatHTG } from "@/lib/utils";
import type { CapitalAccount, LedgerTransaction } from "@/lib/types";

export default function CapitalPage() {
  const [accounts, setAccounts] = useState<CapitalAccount[]>([]);
  const [txs, setTxs] = useState<LedgerTransaction[]>([]);
  const [form, setForm] = useState({
    movement_type: "OPENING_BALANCE",
    amount_htg: "",
    from_account_id: "",
    to_account_id: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/accounts", { cache: "no-store" });
    const json = await res.json();
    setAccounts(json.accounts ?? []);
    setTxs(json.ledgerTransactions ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          from_account_id: form.from_account_id || null,
          to_account_id: form.to_account_id || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error || "Error al registrar movimiento.");
        return;
      }
      setForm({ ...form, amount_htg: "", description: "" });
      setMessage("Movimiento registrado con partida doble cuadrada.");
      await load();
    } finally {
      setSaving(false);
    }
  }

  const cashTotal = accounts
    .filter((a) => a.account_type === "CASH_HTG")
    .reduce((s, a) => s + Number(a.current_balance || 0), 0);
  const bankTotal = accounts
    .filter((a) => a.account_type === "BANK_HTG")
    .reduce((s, a) => s + Number(a.current_balance || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Gestión de Capital</h1>
        <p className="text-sm text-slate-400">
          Registro de capital inicial, depósitos, retiros y ajustes reconciliados
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Caja HTG" value={formatHTG(cashTotal)} icon={Wallet} tone="info" />
        <StatCard label="Bancos HTG" value={formatHTG(bankTotal)} icon={Wallet} tone="positive" />
        <StatCard label="Liquidez Total HTG" value={formatHTG(cashTotal + bankTotal)} icon={Wallet} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSubmit} className="fintech-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-emerald-400" />
            Registrar Movimiento de Capital
          </h2>
          {message && (
            <div className="p-3 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-300">
              {message}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Tipo</label>
              <select
                className="fintech-input w-full"
                value={form.movement_type}
                onChange={(e) => setForm({ ...form, movement_type: e.target.value })}
              >
                <option value="OPENING_BALANCE">Capital Inicial</option>
                <option value="BANK_DEPOSIT">Depósito Bancario</option>
                <option value="BANK_WITHDRAWAL">Retiro Bancario</option>
                <option value="FX_ADJUSTMENT">Ajuste Cambiario</option>
                <option value="MANUAL_ADJUSTMENT">Ajuste Manual</option>
                <option value="RECONCILIATION">Conciliación</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Monto (HTG)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className="fintech-input w-full"
                value={form.amount_htg}
                onChange={(e) => setForm({ ...form, amount_htg: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Cuenta Origen (Crédito)</label>
              <select
                className="fintech-input w-full"
                value={form.from_account_id}
                onChange={(e) => setForm({ ...form, from_account_id: e.target.value })}
              >
                <option value="">Patrimonio / Automático</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Cuenta Destino (Débito)</label>
              <select
                className="fintech-input w-full"
                value={form.to_account_id}
                onChange={(e) => setForm({ ...form, to_account_id: e.target.value })}
              >
                <option value="">Caja HTG / Automático</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Descripción / Justificación</label>
            <input
              required
              minLength={3}
              className="fintech-input w-full"
              placeholder="Ej: Aporte de capital inicial operativo"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <button type="submit" disabled={saving} className="fintech-btn-primary w-full">
            {saving ? "Registrando..." : "Registrar Asiento Balanceado"}
          </button>
        </form>

        <div className="fintech-card p-6 space-y-3 overflow-hidden">
          <h2 className="text-base font-semibold text-white">Últimos Movimientos de Capital</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {txs.length === 0 ? (
              <p className="text-sm text-slate-500">Sin movimientos registrados.</p>
            ) : (
              txs.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{t.description}</p>
                    <p className="text-[11px] text-slate-500">
                      {t.transaction_type} · {formatDateTime(t.transaction_date)}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-400 tabular-nums shrink-0">
                    {formatHTG(t.total_debit_htg)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
