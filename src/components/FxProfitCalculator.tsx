"use client";

import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { Calculator, Check, Pencil, Plus, Trash2, X } from "lucide-react";

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

interface CurrencyMeta {
  code: string;
  country: string;
  flag: string;
  defaultThrough: string;
  defaultRateFromPerThrough: string;
  defaultRateToPerThrough: string;
  defaultDirectCostRate: string;
  defaultCustomerRate: string;
}

interface CountryPairConfig {
  id: string;
  from: string;
  to: string;
  country: string;
  flag: string;
  mode: "direct" | "via";
  throughCurrency: string;
  amount: string;
  customerRate: string;
  directCostRate: string;
  fromPerThrough: string;
  toPerThrough: string;
  buyingFeePct: string;
  fixedFeeInTo: string;
  savedAt?: string;
}

const ALL_CURRENCIES: CurrencyMeta[] = [
  { code: "MXN", country: "Mexico", flag: "🇲🇽", defaultThrough: "USDT", defaultRateFromPerThrough: "20.18", defaultRateToPerThrough: "131", defaultDirectCostRate: "6.49", defaultCustomerRate: "6.3" },
  { code: "USD", country: "United States", flag: "🇺🇸", defaultThrough: "USDT", defaultRateFromPerThrough: "1.00", defaultRateToPerThrough: "131", defaultDirectCostRate: "131", defaultCustomerRate: "128" },
  { code: "DOP", country: "Dominican Republic", flag: "🇩🇴", defaultThrough: "USDT", defaultRateFromPerThrough: "60.50", defaultRateToPerThrough: "131", defaultDirectCostRate: "2.17", defaultCustomerRate: "2.10" },
  { code: "CAD", country: "Canada", flag: "🇨🇦", defaultThrough: "USDT", defaultRateFromPerThrough: "1.39", defaultRateToPerThrough: "131", defaultDirectCostRate: "94.24", defaultCustomerRate: "92" },
  { code: "EUR", country: "Eurozone", flag: "🇪🇺", defaultThrough: "USDT", defaultRateFromPerThrough: "0.92", defaultRateToPerThrough: "131", defaultDirectCostRate: "142.39", defaultCustomerRate: "139" },
  { code: "CLP", country: "Chile", flag: "🇨🇱", defaultThrough: "USDT", defaultRateFromPerThrough: "970", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.135", defaultCustomerRate: "0.130" },
  { code: "BRL", country: "Brazil", flag: "🇧🇷", defaultThrough: "USDT", defaultRateFromPerThrough: "5.80", defaultRateToPerThrough: "131", defaultDirectCostRate: "22.59", defaultCustomerRate: "22.00" },
  { code: "COP", country: "Colombia", flag: "🇨🇴", defaultThrough: "USDT", defaultRateFromPerThrough: "4300", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.0305", defaultCustomerRate: "0.0295" },
  { code: "PEN", country: "Peru", flag: "🇵🇪", defaultThrough: "USDT", defaultRateFromPerThrough: "3.75", defaultRateToPerThrough: "131", defaultDirectCostRate: "34.93", defaultCustomerRate: "34.00" },
  { code: "ARS", country: "Argentina", flag: "🇦🇷", defaultThrough: "USDT", defaultRateFromPerThrough: "1150", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.114", defaultCustomerRate: "0.110" },
  { code: "GBP", country: "United Kingdom", flag: "🇬🇧", defaultThrough: "USDT", defaultRateFromPerThrough: "0.79", defaultRateToPerThrough: "131", defaultDirectCostRate: "165.82", defaultCustomerRate: "162" },
  { code: "CHF", country: "Switzerland", flag: "🇨🇭", defaultThrough: "USDT", defaultRateFromPerThrough: "0.88", defaultRateToPerThrough: "131", defaultDirectCostRate: "148.86", defaultCustomerRate: "145" },
  { code: "JPY", country: "Japan", flag: "🇯🇵", defaultThrough: "USDT", defaultRateFromPerThrough: "152", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.862", defaultCustomerRate: "0.84" },
  { code: "CNY", country: "China", flag: "🇨🇳", defaultThrough: "USDT", defaultRateFromPerThrough: "7.25", defaultRateToPerThrough: "131", defaultDirectCostRate: "18.07", defaultCustomerRate: "17.60" },
  { code: "GTQ", country: "Guatemala", flag: "🇬🇹", defaultThrough: "USDT", defaultRateFromPerThrough: "7.75", defaultRateToPerThrough: "131", defaultDirectCostRate: "16.90", defaultCustomerRate: "16.40" },
  { code: "CRC", country: "Costa Rica", flag: "🇨🇷", defaultThrough: "USDT", defaultRateFromPerThrough: "515", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.254", defaultCustomerRate: "0.245" },
  { code: "PAB", country: "Panama", flag: "🇵🇦", defaultThrough: "USDT", defaultRateFromPerThrough: "1.00", defaultRateToPerThrough: "131", defaultDirectCostRate: "131", defaultCustomerRate: "128" },
  { code: "JMD", country: "Jamaica", flag: "🇯🇲", defaultThrough: "USDT", defaultRateFromPerThrough: "156", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.84", defaultCustomerRate: "0.81" },
  { code: "BSD", country: "Bahamas", flag: "🇧🇸", defaultThrough: "USDT", defaultRateFromPerThrough: "1.00", defaultRateToPerThrough: "131", defaultDirectCostRate: "131", defaultCustomerRate: "128" },
  { code: "TTD", country: "Trinidad & Tobago", flag: "🇹🇹", defaultThrough: "USDT", defaultRateFromPerThrough: "6.78", defaultRateToPerThrough: "131", defaultDirectCostRate: "19.32", defaultCustomerRate: "18.80" },
  { code: "HTG", country: "Haiti", flag: "🇭🇹", defaultThrough: "USDT", defaultRateFromPerThrough: "131", defaultRateToPerThrough: "1", defaultDirectCostRate: "0.0076", defaultCustomerRate: "0.0074" },
  { code: "VES", country: "Venezuela", flag: "🇻🇪", defaultThrough: "USDT", defaultRateFromPerThrough: "55", defaultRateToPerThrough: "131", defaultDirectCostRate: "2.38", defaultCustomerRate: "2.30" },
  { code: "PYG", country: "Paraguay", flag: "🇵🇾", defaultThrough: "USDT", defaultRateFromPerThrough: "7800", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.0168", defaultCustomerRate: "0.0162" },
  { code: "UYU", country: "Uruguay", flag: "🇺🇾", defaultThrough: "USDT", defaultRateFromPerThrough: "42", defaultRateToPerThrough: "131", defaultDirectCostRate: "3.12", defaultCustomerRate: "3.00" },
  { code: "BOB", country: "Bolivia", flag: "🇧🇴", defaultThrough: "USDT", defaultRateFromPerThrough: "10.50", defaultRateToPerThrough: "131", defaultDirectCostRate: "12.48", defaultCustomerRate: "12.10" },
  { code: "HNL", country: "Honduras", flag: "🇭🇳", defaultThrough: "USDT", defaultRateFromPerThrough: "25.30", defaultRateToPerThrough: "131", defaultDirectCostRate: "5.18", defaultCustomerRate: "5.00" },
  { code: "NIO", country: "Nicaragua", flag: "🇳🇮", defaultThrough: "USDT", defaultRateFromPerThrough: "36.80", defaultRateToPerThrough: "131", defaultDirectCostRate: "3.56", defaultCustomerRate: "3.45" },
  { code: "XOF", country: "West Africa", flag: "🌍", defaultThrough: "USDT", defaultRateFromPerThrough: "605", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.216", defaultCustomerRate: "0.210" },
  { code: "NGN", country: "Nigeria", flag: "🇳🇬", defaultThrough: "USDT", defaultRateFromPerThrough: "1600", defaultRateToPerThrough: "131", defaultDirectCostRate: "0.0819", defaultCustomerRate: "0.079" },
  { code: "INR", country: "India", flag: "🇮🇳", defaultThrough: "USDT", defaultRateFromPerThrough: "85", defaultRateToPerThrough: "131", defaultDirectCostRate: "1.54", defaultCustomerRate: "1.50" },
  { code: "USDT", country: "Tether", flag: "₮", defaultThrough: "USD", defaultRateFromPerThrough: "1", defaultRateToPerThrough: "131", defaultDirectCostRate: "131", defaultCustomerRate: "128" },
];

const THROUGH_CURRENCIES = ["USDT", "USD", "USDC", "EUR", "BTC", "ETH", "MXN", "DOP", "CAD", "HTG"];

const STORAGE_KEY = "fx_profit_calculator_pairs_v1";

const DEFAULT_PAIRS: CountryPairConfig[] = [
  {
    id: "MXN-HTG",
    from: "MXN",
    to: "HTG",
    country: "Mexico",
    flag: "🇲🇽",
    mode: "via",
    throughCurrency: "USDT",
    amount: "150000",
    customerRate: "6.3",
    directCostRate: "6.4916",
    fromPerThrough: "20.18",
    toPerThrough: "131",
    buyingFeePct: "0",
    fixedFeeInTo: "0",
  },
];

function formatNum(value: Decimal | number, decimals = 2): string {
  const num = value instanceof Decimal ? value.toNumber() : value;
  if (!Number.isFinite(num)) return "0.00";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

function formatRate(value: Decimal): string {
  const num = value.toNumber();
  if (!Number.isFinite(num) || num === 0) return "0.0000";
  if (Math.abs(num) < 0.1) return value.toFixed(6);
  if (Math.abs(num) < 1) return value.toFixed(4);
  return value.toFixed(4);
}

export function FxProfitCalculator() {
  const [pairs, setPairs] = useState<CountryPairConfig[]>(DEFAULT_PAIRS);
  const [activeId, setActiveId] = useState<string>("MXN-HTG");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // Add Country modal state
  const [addSearch, setAddSearch] = useState("");
  const [addTarget, setAddTarget] = useState("HTG");
  const [customCode, setCustomCode] = useState("");
  const [customCountry, setCustomCountry] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CountryPairConfig[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPairs(parsed);
          setActiveId(parsed[0].id);
        }
      }
    } catch {
      // keep defaults
    }
  }, []);

  const active = useMemo(
    () => pairs.find((p) => p.id === activeId) ?? pairs[0],
    [pairs, activeId]
  );

  function updateActive(patch: Partial<CountryPairConfig>) {
    setJustSaved(false);
    setPairs((prev) =>
      prev.map((p) => (p.id === active.id ? { ...p, ...patch } : p))
    );
  }

  function handleSaveRate() {
    const updated = pairs.map((p) =>
      p.id === active.id ? { ...p, savedAt: new Date().toISOString() } : p
    );
    setPairs(updated);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2200);
  }

  function handleAddCurrency(meta: CurrencyMeta) {
    const to = addTarget.toUpperCase() || "HTG";
    const id = `${meta.code}-${to}`;
    const existing = pairs.find((p) => p.id === id);
    if (existing) {
      setActiveId(existing.id);
      setShowAddModal(false);
      return;
    }

    const newPair: CountryPairConfig = {
      id,
      from: meta.code,
      to,
      country: meta.country,
      flag: meta.flag,
      mode: "via",
      throughCurrency: meta.defaultThrough,
      amount: meta.code === "USD" || meta.code === "EUR" || meta.code === "CAD" || meta.code === "GBP" ? "1000" : "10000",
      customerRate: meta.defaultCustomerRate,
      directCostRate: meta.defaultDirectCostRate,
      fromPerThrough: meta.defaultRateFromPerThrough,
      toPerThrough: meta.defaultRateToPerThrough,
      buyingFeePct: "0",
      fixedFeeInTo: "0",
    };

    const next = [...pairs, newPair];
    setPairs(next);
    setActiveId(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setShowAddModal(false);
    setAddSearch("");
  }

  function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    const code = customCode.trim().toUpperCase();
    if (!code || code.length < 2 || code.length > 6) return;
    handleAddCurrency({
      code,
      country: customCountry.trim() || code,
      flag: "🌐",
      defaultThrough: "USDT",
      defaultRateFromPerThrough: "1",
      defaultRateToPerThrough: "131",
      defaultDirectCostRate: "1",
      defaultCustomerRate: "1",
    });
    setCustomCode("");
    setCustomCountry("");
  }

  function handleDeletePair(id: string) {
    if (pairs.length <= 1) return;
    const next = pairs.filter((p) => p.id !== id);
    setPairs(next);
    setActiveId(next[0].id);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setShowSettingsModal(false);
  }

  const calc = useMemo(() => {
    const parse = (v: string) => {
      try {
        const cleaned = v.replace(/,/g, "").trim();
        return cleaned ? new Decimal(cleaned) : new Decimal(0);
      } catch {
        return new Decimal(0);
      }
    };

    const amount = parse(active.amount);
    const customerRate = parse(active.customerRate);
    const feeFactor = new Decimal(1).minus(parse(active.buyingFeePct).div(100));
    const fixedFee = parse(active.fixedFeeInTo);

    let rawCostRate = new Decimal(0);
    if (active.mode === "via") {
      const fromPerT = parse(active.fromPerThrough);
      const toPerT = parse(active.toPerThrough);
      if (fromPerT.gt(0) && toPerT.gt(0)) {
        rawCostRate = toPerT.div(fromPerT);
      }
    } else {
      rawCostRate = parse(active.directCostRate);
    }

    // Apply buying fees: lower effective yield in target currency
    const grossValueInTo = amount.mul(rawCostRate);
    const netValueInTo = grossValueInTo.mul(feeFactor).minus(fixedFee);
    const effectiveCostRate = amount.gt(0) ? netValueInTo.div(amount) : rawCostRate;

    const paidToCustomerInTo = amount.mul(customerRate);
    const profitInTo = netValueInTo.minus(paidToCustomerInTo);
    const profitInFrom = effectiveCostRate.gt(0)
      ? profitInTo.div(effectiveCostRate)
      : new Decimal(0);

    const marginPct = netValueInTo.gt(0)
      ? profitInTo.div(netValueInTo).mul(100)
      : new Decimal(0);

    const status: "PROFIT" | "LOSS" | "EVEN" = profitInTo.gt("0.01")
      ? "PROFIT"
      : profitInTo.lt("-0.01")
        ? "LOSS"
        : "EVEN";

    return {
      effectiveCostRate,
      profitInTo,
      profitInFrom,
      marginPct,
      breakEvenRate: effectiveCostRate,
      status,
    };
  }, [active]);

  const filteredCurrencies = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    if (!q) return ALL_CURRENCIES;
    return ALL_CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    );
  }, [addSearch]);

  const routeLabel =
    active.mode === "via"
      ? `${active.from} → ${active.throughCurrency} → ${active.to}`
      : `${active.from} → ${active.to}`;

  const statusBadge =
    calc.status === "PROFIT"
      ? { label: "Profitable", cls: "bg-[#e7f6ee] text-[#15803d]" }
      : calc.status === "LOSS"
        ? { label: "Loss", cls: "bg-[#fdecec] text-[#dc2626]" }
        : { label: "Break-even", cls: "bg-[#fef6e4] text-[#b45309]" };

  const valueColor =
    calc.status === "PROFIT"
      ? "text-[#15803d]"
      : calc.status === "LOSS"
        ? "text-[#dc2626]"
        : "text-[#b45309]";

  return (
    <div className="w-full max-w-[920px] bg-white border border-[#e6e6e1] rounded-[24px] p-6 sm:p-8 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-[#f4f4f1] flex items-center justify-center text-zinc-800 shrink-0">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[19px] font-semibold tracking-tight text-zinc-900 leading-tight">
              FX &amp; Profit Calculator
            </h1>
            <p className="text-[13px] text-zinc-500 mt-0.5">
              Automatic profit &amp; loss · simulation only
            </p>
          </div>
        </div>

        <span
          className={`px-3.5 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap ${statusBadge.cls}`}
        >
          {statusBadge.label}
        </span>
      </div>

      {/* Country / Currency Pair Pills */}
      <div className="flex flex-wrap items-center gap-2.5 mb-6">
        {pairs.map((p) => {
          const isActive = p.id === active.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveId(p.id)}
              className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors inline-flex items-center gap-1.5 border ${
                isActive
                  ? "bg-[#18181b] text-white border-[#18181b]"
                  : "bg-white text-zinc-700 border-[#deded8] hover:border-zinc-400"
              }`}
            >
              <span>{p.flag}</span>
              <span>
                {p.from} → {p.to}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="px-3.5 py-1.5 rounded-full text-[13px] font-medium text-zinc-700 bg-white border border-[#deded8] hover:border-zinc-400 inline-flex items-center gap-1 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Add country
        </button>

        <button
          type="button"
          onClick={() => setShowSettingsModal(true)}
          className="px-2 py-1.5 text-[13px] font-medium text-zinc-700 hover:text-zinc-950 inline-flex items-center gap-1.5 transition-colors"
        >
          <Pencil className="h-3.5 w-3.5" />
          {active.country} settings
        </button>
      </div>

      {/* Primary Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <div>
          <label className="block text-[13px] font-medium text-zinc-500 mb-2">
            Transaction amount ({active.from})
          </label>
          <input
            type="text"
            inputMode="decimal"
            className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[16px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums transition-colors"
            value={active.amount}
            onChange={(e) => updateActive({ amount: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-zinc-500 mb-2">
            Customer rate ({active.to}/{active.from})
          </label>
          <input
            type="text"
            inputMode="decimal"
            className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[16px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums transition-colors"
            value={active.customerRate}
            onChange={(e) => updateActive({ customerRate: e.target.value })}
          />
        </div>
      </div>

      {/* Mode Switch */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => updateActive({ mode: "direct" })}
          className={`px-4 py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
            active.mode === "direct"
              ? "bg-[#18181b] text-white border-[#18181b]"
              : "bg-white text-zinc-700 border-[#deded8] hover:border-zinc-400"
          }`}
        >
          Direct purchase
        </button>
        <button
          type="button"
          onClick={() => updateActive({ mode: "via" })}
          className={`px-4 py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
            active.mode === "via"
              ? "bg-[#18181b] text-white border-[#18181b]"
              : "bg-white text-zinc-700 border-[#deded8] hover:border-zinc-400"
          }`}
        >
          Via another currency
        </button>
      </div>

      {/* Route Subtitle */}
      <div className="text-[14px] font-medium text-zinc-900 mb-3">
        {routeLabel}
      </div>

      {/* Conversion Rate Inputs */}
      {active.mode === "via" ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div>
            <label className="block text-[13px] text-zinc-500 mb-2">
              Through currency
            </label>
            <select
              className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[15px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900"
              value={active.throughCurrency}
              onChange={(e) => updateActive({ throughCurrency: e.target.value })}
            >
              {THROUGH_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[13px] text-zinc-500 mb-2">
              {active.from} per 1 {active.throughCurrency}
            </label>
            <input
              type="text"
              inputMode="decimal"
              className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[15px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums"
              value={active.fromPerThrough}
              onChange={(e) => updateActive({ fromPerThrough: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[13px] text-zinc-500 mb-2">
              {active.to} per 1 {active.throughCurrency}
            </label>
            <input
              type="text"
              inputMode="decimal"
              className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[15px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums"
              value={active.toPerThrough}
              onChange={(e) => updateActive({ toPerThrough: e.target.value })}
            />
            <p className="text-[12px] text-zinc-500 mt-1.5 tabular-nums">
              1 {active.throughCurrency} = {active.toPerThrough || "0"} {active.to}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-[13px] text-zinc-500 mb-2">
              Your buying rate ({active.to}/{active.from})
            </label>
            <input
              type="text"
              inputMode="decimal"
              className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[15px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums"
              value={active.directCostRate}
              onChange={(e) => updateActive({ directCostRate: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[13px] text-zinc-500 mb-2">
              Buying fee (%)
            </label>
            <input
              type="text"
              inputMode="decimal"
              className="w-full h-12 px-4 rounded-xl border border-[#deded8] bg-white text-[15px] font-medium text-zinc-900 focus:outline-none focus:border-zinc-900 tabular-nums"
              value={active.buyingFeePct}
              onChange={(e) => updateActive({ buyingFeePct: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* Results Section */}
      <div className="pt-5 border-t border-[#ededE8]">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-[14px] font-semibold text-zinc-900">Your result</h2>
          <span className="text-[12px] text-zinc-500">{routeLabel}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
          <div className="rounded-2xl border border-[#e6e6e1] p-5 bg-white">
            <p className="text-[13px] text-zinc-500 mb-1.5">Effective cost rate</p>
            <p className="text-[24px] font-semibold tracking-tight text-zinc-900 tabular-nums">
              {formatRate(calc.effectiveCostRate)}
            </p>
            <p className="text-[12px] text-zinc-500 mt-1">
              {active.to} per 1 {active.from} · after buying fees
            </p>
          </div>

          <div className="rounded-2xl border border-[#e6e6e1] p-5 bg-white">
            <p className="text-[13px] text-zinc-500 mb-1.5">Profit margin</p>
            <p className={`text-[24px] font-semibold tracking-tight tabular-nums ${valueColor}`}>
              {calc.marginPct.toFixed(2)}%
            </p>
          </div>

          <div className="rounded-2xl border border-[#e6e6e1] p-5 bg-white">
            <p className="text-[13px] text-zinc-500 mb-1.5">Profit in {active.to}</p>
            <p className={`text-[24px] font-semibold tracking-tight tabular-nums ${valueColor}`}>
              {formatNum(calc.profitInTo, 2)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#e6e6e1] p-5 bg-white">
            <p className="text-[13px] text-zinc-500 mb-1.5">Profit in {active.from}</p>
            <p className={`text-[24px] font-semibold tracking-tight tabular-nums ${valueColor}`}>
              {formatNum(calc.profitInFrom, 2)}
            </p>
            <p className="text-[12px] text-zinc-500 mt-1">
              Valued at your cost rate
            </p>
          </div>
        </div>

        {/* Break-even row */}
        <div className="flex items-center justify-between text-[13px] mb-4 px-1">
          <span className="text-zinc-500">Break-even customer rate</span>
          <span className="font-semibold text-zinc-900 tabular-nums">
            {formatRate(calc.breakEvenRate)}
          </span>
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={handleSaveRate}
          className="w-full h-11 rounded-xl border border-[#deded8] bg-white hover:bg-[#f8f8f5] text-[14px] font-medium text-zinc-900 transition-colors flex items-center justify-center gap-2"
        >
          {justSaved ? (
            <>
              <Check className="h-4 w-4 text-[#15803d]" />
              Saved for {active.from} → {active.to}
            </>
          ) : (
            "Save as my rate"
          )}
        </button>
      </div>

      {/* Add Country / Currency Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#e6e6e1] shadow-xl p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-zinc-900">
                Add currency pair
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <input
                type="text"
                placeholder="Search currency or country..."
                className="col-span-2 h-10 px-3 rounded-lg border border-[#deded8] text-sm focus:outline-none focus:border-zinc-900"
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
              />
              <select
                className="h-10 px-2 rounded-lg border border-[#deded8] text-sm bg-white focus:outline-none focus:border-zinc-900"
                value={addTarget}
                onChange={(e) => setAddTarget(e.target.value)}
                title="Target currency"
              >
                {ALL_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    → {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 border border-zinc-100 rounded-xl mb-4">
              {filteredCurrencies.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => handleAddCurrency(c)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-zinc-50 text-left text-sm"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="text-base">{c.flag}</span>
                    <span className="font-medium text-zinc-900">{c.country}</span>
                  </span>
                  <span className="text-xs font-mono text-zinc-500">
                    {c.code} → {addTarget}
                  </span>
                </button>
              ))}
            </div>

            <form onSubmit={handleAddCustom} className="pt-3 border-t border-zinc-100 space-y-2">
              <p className="text-xs font-medium text-zinc-500">Or add a custom currency</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Code (e.g. XAF)"
                  className="w-28 h-9 px-2.5 rounded-lg border border-[#deded8] text-xs uppercase"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                />
                <input
                  type="text"
                  placeholder="Country name"
                  className="flex-1 h-9 px-2.5 rounded-lg border border-[#deded8] text-xs"
                  value={customCountry}
                  onChange={(e) => setCustomCountry(e.target.value)}
                />
                <button
                  type="submit"
                  className="px-3 h-9 rounded-lg bg-[#18181b] text-white text-xs font-medium"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Country Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#e6e6e1] shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900">
                {active.flag} {active.country} settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1">
                Buying fee (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                className="w-full h-10 px-3 rounded-lg border border-[#deded8] text-sm"
                value={active.buyingFeePct}
                onChange={(e) => updateActive({ buyingFeePct: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1">
                Fixed fee ({active.to})
              </label>
              <input
                type="text"
                inputMode="decimal"
                className="w-full h-10 px-3 rounded-lg border border-[#deded8] text-sm"
                value={active.fixedFeeInTo}
                onChange={(e) => updateActive({ fixedFeeInTo: e.target.value })}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {pairs.length > 1 ? (
                <button
                  type="button"
                  onClick={() => handleDeletePair(active.id)}
                  className="text-xs font-medium text-red-600 hover:text-red-700 inline-flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove pair
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => {
                  handleSaveRate();
                  setShowSettingsModal(false);
                }}
                className="px-4 h-9 rounded-lg bg-[#18181b] text-white text-xs font-medium"
              >
                Save settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
