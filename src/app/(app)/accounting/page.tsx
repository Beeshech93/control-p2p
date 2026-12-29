"use client";

import { useEffect, useState } from "react";
import { BookOpen, RefreshCw } from "lucide-react";
import { formatDateTime, formatHTG } from "@/lib/utils";
import type { CapitalAccount, ExchangeRate, LedgerEntry } from "@/lib/types";

export default function AccountingPage() {
  const [accounts, setAccounts] = useState<CapitalAccount[]>([]);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [rateValue, setRateValue] = useState("");
  const [notes, setNotes] = useState("");

  async function load() {
    const [accRes, rateRes] = await Promise.all([
      fetch("/api/accounts", { cache: "no-store" }),
      fetch("/api/exchange-rates", { cache: "no-store" }),
    ]);
    const accJson = await accRes.json();
    const rateJson = await rateRes.json();
    setAccounts(accJson.accounts ?? []);
    setEntries(accJson.ledgerEntries ?? []);
    setRates(rateJson.rates ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/exchange-rates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from_currency: fromCurrency,
        to_currency: "HTG",
        rate: rateValue,
        source: "MANUAL",
        notes,
      }),
    });
    if (res.ok) {
      setRateValue("");
      setNotes("");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-emerald-400" />
            Contabilidad HTG (Partida Doble)
          </h1>
          <p className="text-sm text-slate-400">
            Plan de cuentas, libro mayor auditable y tasas de conversión a HTG
          </p>
        </div>
        <button onClick={load} className="fintech-btn-secondary p-2">
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {/* Chart of Accounts */}
      <div className="fintech-card overflow-hidden">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-white">Plan de Cuentas</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/70 text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Cuenta</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Moneda</th>
                <th className="px-4 py-3 text-right">Saldo Actual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {accounts.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-mono text-slate-300">{a.code}</td>
                  <td className="px-4 py-3 font-medium text-white">{a.name}</td>
                  <td className="px-4 py-3 text-slate-400">{a.account_type}</td>
                  <td className="px-4 py-3 text-slate-400">{a.currency}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-400">
                    {a.currency === "USDT"
                      ? `${Number(a.current_balance).toFixed(4)} USDT`
                      : formatHTG(a.current_balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exchange Rate Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveRate} className="fintech-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Registrar Tasa de Conversión a HTG (Auditable)
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Moneda Origen</label>
              <input
                className="fintech-input w-full uppercase"
                value={fromCurrency}
                onChange={(e) => setFromCurrency(e.target.value.toUpperCase())}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">1 {fromCurrency} = HTG</label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                className="fintech-input w-full"
                value={rateValue}
                onChange={(e) => setRateValue(e.target.value)}
                required
              />
            </div>
          </div>
          <input
            className="fintech-input w-full"
            placeholder="Nota (ej: tasa referencia bancaria)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button type="submit" className="fintech-btn-primary w-full">
            Guardar Tasa de Cambio
          </button>
        </form>

        <div className="fintech-card p-5 space-y-2">
          <h2 className="text-sm font-semibold text-white mb-2">Historial de Tasas</h2>
          {rates.length === 0 ? (
            <p className="text-xs text-slate-500">Sin tasas registradas todavía.</p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {rates.map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <span className="font-mono text-white">
                    1 {r.from_currency} = {Number(r.rate).toFixed(4)} {r.to_currency}
                  </span>
                  <span className="text-slate-400">{formatDateTime(r.effective_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ledger Entries */}
      <div className="fintech-card overflow-hidden">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-white">Asientos del Libro Mayor</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/70 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Cuenta</th>
                <th className="px-4 py-3">Lado</th>
                <th className="px-4 py-3">Descripción</th>
                <th className="px-4 py-3 text-right">Monto (HTG)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Sin asientos contables registrados.
                  </td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                      {formatDateTime(e.created_at)}
                    </td>
                    <td className="px-4 py-3 text-white">
                      {e.capital_accounts?.code} — {e.capital_accounts?.name}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          e.entry_side === "DEBIT"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-sky-500/15 text-sky-400"
                        }`}
                      >
                        {e.entry_side === "DEBIT" ? "DÉBITO" : "CRÉDITO"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{e.description || "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-white">
                      {formatHTG(e.amount_htg)}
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
