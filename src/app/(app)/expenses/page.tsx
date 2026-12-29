"use client";

import { useEffect, useState } from "react";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { EXPENSE_CATEGORY_LABELS } from "@/lib/i18n";
import { formatDateTime, formatHTG } from "@/lib/utils";
import type { Expense } from "@/lib/types";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [form, setForm] = useState({
    category: "BANK_FEE",
    description: "",
    amount_original: "",
    currency: "HTG",
    exchange_rate_to_htg: "1",
  });
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/expenses", { cache: "no-store" });
    const json = await res.json();
    setExpenses(json.expenses ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setForm({ ...form, description: "", amount_original: "" });
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  const totalHtg = expenses.reduce((s, e) => s + Number(e.amount_htg || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Receipt className="h-6 w-6 text-red-400" />
            Gastos Operativos
          </h1>
          <p className="text-sm text-slate-400">
            Comisiones bancarias, transferencias, telecomunicaciones y otros gastos
          </p>
        </div>
        <div className="fintech-card px-4 py-2 text-right">
          <div className="text-[10px] uppercase text-slate-400">Total Gastos</div>
          <div className="text-lg font-bold text-red-400 tabular-nums">{formatHTG(totalHtg)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} className="fintech-card p-6 space-y-3 h-fit">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-400" />
            Registrar Gasto
          </h2>
          <select
            className="fintech-input w-full"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            className="fintech-input w-full"
            placeholder="Descripción"
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="fintech-input w-full"
              placeholder="Monto"
              required
              value={form.amount_original}
              onChange={(e) => setForm({ ...form, amount_original: e.target.value })}
            />
            <input
              className="fintech-input w-full uppercase"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
            />
          </div>
          {form.currency !== "HTG" && (
            <input
              type="number"
              step="0.0001"
              min="0.0001"
              className="fintech-input w-full"
              placeholder="Tasa a HTG"
              value={form.exchange_rate_to_htg}
              onChange={(e) => setForm({ ...form, exchange_rate_to_htg: e.target.value })}
            />
          )}
          <button type="submit" disabled={saving} className="fintech-btn-primary w-full">
            {saving ? "Guardando..." : "Registrar Gasto"}
          </button>
        </form>

        <div className="lg:col-span-2 fintech-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900/70 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Descripción</th>
                  <th className="px-4 py-3 text-right">Monto HTG</th>
                  <th className="px-4 py-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      Sin gastos registrados.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                        {formatDateTime(e.expense_date)}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}
                      </td>
                      <td className="px-4 py-3 text-white">{e.description}</td>
                      <td className="px-4 py-3 text-right font-semibold text-red-400 tabular-nums">
                        {formatHTG(e.amount_htg)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => handleDelete(e.id)}
                          className="text-slate-500 hover:text-red-400 p-1"
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
