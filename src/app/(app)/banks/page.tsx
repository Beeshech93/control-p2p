"use client";

import { useEffect, useState } from "react";
import { Building2, Plus } from "lucide-react";
import { formatHTG } from "@/lib/utils";
import type { CapitalAccount } from "@/lib/types";

export default function BanksPage() {
  const [accounts, setAccounts] = useState<CapitalAccount[]>([]);
  const [form, setForm] = useState({
    code: "",
    name: "",
    institution_name: "",
    account_number_masked: "",
    opening_balance: "0",
  });
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/accounts", { cache: "no-store" });
    const json = await res.json();
    setAccounts(
      (json.accounts ?? []).filter((a: CapitalAccount) => a.account_type === "BANK_HTG")
    );
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_BANK", ...form, currency: "HTG" }),
      });
      if (res.ok) {
        setForm({
          code: "",
          name: "",
          institution_name: "",
          account_number_masked: "",
          opening_balance: "0",
        });
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Building2 className="h-6 w-6 text-emerald-400" />
          Cuentas Bancarias y Wallets HTG
        </h1>
        <p className="text-sm text-slate-400">
          Gestiona cuentas de bancos locales (Sogebank, Unibank, BNC) y billeteras (MonCash, NatCash)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="fintech-card p-6 space-y-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-400" />
            Agregar Cuenta
          </h2>
          <input
            className="fintech-input w-full"
            placeholder="Código único (ej: 1010)"
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
          <input
            className="fintech-input w-full"
            placeholder="Nombre (ej: MonCash Operativo)"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className="fintech-input w-full"
            placeholder="Institución (ej: Digicel / Sogebank)"
            required
            value={form.institution_name}
            onChange={(e) => setForm({ ...form, institution_name: e.target.value })}
          />
          <input
            className="fintech-input w-full"
            placeholder="Número enmascarado (ej: ••••4821)"
            value={form.account_number_masked}
            onChange={(e) => setForm({ ...form, account_number_masked: e.target.value })}
          />
          <input
            type="number"
            step="0.01"
            min="0"
            className="fintech-input w-full"
            placeholder="Saldo inicial (HTG)"
            value={form.opening_balance}
            onChange={(e) => setForm({ ...form, opening_balance: e.target.value })}
          />
          <button type="submit" disabled={saving} className="fintech-btn-primary w-full">
            {saving ? "Guardando..." : "Crear Cuenta Bancaria"}
          </button>
        </form>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
          {accounts.length === 0 ? (
            <div className="sm:col-span-2 fintech-card p-8 text-center text-sm text-slate-500">
              Aún no has registrado cuentas bancarias o billeteras.
            </div>
          ) : (
            accounts.map((a) => (
              <div key={a.id} className="fintech-card p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">{a.code}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-400">
                    {a.currency}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-white">{a.name}</h3>
                <p className="text-xs text-slate-400">
                  {a.institution_name} {a.account_number_masked ? `· ${a.account_number_masked}` : ""}
                </p>
                <p className="text-xl font-bold text-emerald-400 tabular-nums pt-2">
                  {formatHTG(a.current_balance)}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
