"use client";

import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import {
  Calculator,
  TrendingUp,
  TrendingDown,
  Minus,
  Package,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { formatHTG, formatPercent, formatUSDT } from "@/lib/utils";

type CalcMode = "cycle" | "inventory";

export default function CalculatorPage() {
  const [mode, setMode] = useState<CalcMode>("cycle");

  // Inputs
  const [usdtAmount, setUsdtAmount] = useState("100");
  const [buyPrice, setBuyPrice] = useState("132");
  const [sellPrice, setSellPrice] = useState("136");
  const [currency, setCurrency] = useState("HTG");
  const [rateToHtg, setRateToHtg] = useState("1");
  const [autoSell, setAutoSell] = useState(true);
  const [targetMarginPct, setTargetMarginPct] = useState("3");
  const [buyFeePct, setBuyFeePct] = useState("0");
  const [sellFeePct, setSellFeePct] = useState("0");
  const [bankFeeHtg, setBankFeeHtg] = useState("0");
  const [otherExpenseHtg, setOtherExpenseHtg] = useState("0");

  // Real inventory WAC loaded from DB
  const [avgInventoryCost, setAvgInventoryCost] = useState<string | null>(null);
  const [availableInventory, setAvailableInventory] = useState<string | null>(null);
  const [loadingInv, setLoadingInv] = useState(false);

  // Quick save state (works locally with no login, plus syncs to DB if logged in)
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [localHistory, setLocalHistory] = useState<
    Array<{
      id: string;
      date: string;
      usdt: string;
      buyHtg: string;
      sellHtg: string;
      expensesHtg: string;
      netProfitHtg: string;
      marginPct: string;
      verdict: "PROFIT" | "LOSS" | "BREAKEVEN";
    }>
  >([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("p2p_calc_history");
      if (raw) setLocalHistory(JSON.parse(raw));
    } catch {}

    setLoadingInv(true);
    fetch("/api/orders", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.inventory) {
          setAvgInventoryCost(json.inventory.averageCostHtg);
          setAvailableInventory(json.inventory.availableUsdt);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingInv(false));
  }, []);

  // Auto-calculate intelligent sell price whenever autoSell is enabled
  useEffect(() => {
    if (!autoSell) return;
    try {
      const qty = new Decimal(usdtAmount || 0);
      const fx = currency === "HTG" ? new Decimal(1) : new Decimal(rateToHtg || 1);
      if (qty.lte(0) || fx.lte(0)) return;

      const effectiveBuyPriceHtg =
        mode === "inventory" && avgInventoryCost && Number(avgInventoryCost) > 0
          ? new Decimal(avgInventoryCost)
          : new Decimal(buyPrice || 0).mul(fx);

      const bFeePct = new Decimal(buyFeePct || 0).div(100);
      const sFeePct = new Decimal(sellFeePct || 0).div(100);
      const fixedFeesHtg = new Decimal(bankFeeHtg || 0).plus(new Decimal(otherExpenseHtg || 0));
      const desiredPct = new Decimal(targetMarginPct || 0).div(100);

      const grossBuyCostHtg = qty.mul(effectiveBuyPriceHtg);
      const buyFeeHtg = grossBuyCostHtg.mul(bFeePct);
      const totalInvestmentHtg = grossBuyCostHtg.plus(buyFeeHtg);
      const desiredProfit = totalInvestmentHtg.mul(desiredPct);
      const denom = qty.mul(new Decimal(1).minus(sFeePct));
      if (denom.lte(0)) return;

      const recommendedPriceHtg = totalInvestmentHtg
        .plus(fixedFeesHtg)
        .plus(desiredProfit)
        .div(denom);
      const recommendedInCurrency = recommendedPriceHtg.div(fx);

      setSellPrice(recommendedInCurrency.toFixed(2));
    } catch {
      // ignore invalid partial inputs while user is typing
    }
  }, [
    autoSell,
    mode,
    usdtAmount,
    buyPrice,
    currency,
    rateToHtg,
    targetMarginPct,
    buyFeePct,
    sellFeePct,
    bankFeeHtg,
    otherExpenseHtg,
    avgInventoryCost,
  ]);

  function handleCurrencyChange(next: string) {
    setCurrency(next);
    if (next === "HTG") {
      setRateToHtg("1");
      if (Number(buyPrice) < 50) setBuyPrice("132");
    } else if (next === "MXN") {
      setRateToHtg("6.30");
      if (Number(buyPrice) > 50) setBuyPrice("20.50");
    } else if (next === "USD") {
      setRateToHtg("132.00");
      if (Number(buyPrice) > 50) setBuyPrice("1.00");
    } else if (next === "DOP") {
      setRateToHtg("2.20");
      if (Number(buyPrice) > 100) setBuyPrice("60.00");
    }
  }

  const result = useMemo(() => {
    const qty = new Decimal(usdtAmount || 0);
    const fx = currency === "HTG" ? new Decimal(1) : new Decimal(rateToHtg || 1);
    const effectiveBuyPriceHtg =
      mode === "inventory" && avgInventoryCost && Number(avgInventoryCost) > 0
        ? new Decimal(avgInventoryCost)
        : new Decimal(buyPrice || 0).mul(fx);
    const effectiveSellPriceHtg = new Decimal(sellPrice || 0).mul(fx);

    const bFeePct = new Decimal(buyFeePct || 0).div(100);
    const sFeePct = new Decimal(sellFeePct || 0).div(100);
    const fixedFeesHtg = new Decimal(bankFeeHtg || 0).plus(new Decimal(otherExpenseHtg || 0));

    // Gross purchase & sale
    const grossBuyCostHtg = qty.mul(effectiveBuyPriceHtg);
    const buyFeeHtg = grossBuyCostHtg.mul(bFeePct);
    const totalInvestmentHtg = grossBuyCostHtg.plus(buyFeeHtg);

    const grossSaleHtg = qty.mul(effectiveSellPriceHtg);
    const sellFeeHtg = grossSaleHtg.mul(sFeePct);
    const netSaleProceedsHtg = grossSaleHtg.minus(sellFeeHtg);

    const totalExpensesHtg = buyFeeHtg.plus(sellFeeHtg).plus(fixedFeesHtg);
    const netProfitHtg = netSaleProceedsHtg.minus(grossBuyCostHtg).minus(buyFeeHtg).minus(fixedFeesHtg);
    const profitPerUsdtHtg = qty.gt(0) ? netProfitHtg.div(qty) : new Decimal(0);
    const marginPct = totalInvestmentHtg.gt(0)
      ? netProfitHtg.div(totalInvestmentHtg).mul(100)
      : new Decimal(0);

    // Break-even sell price in HTG:
    // qty * P * (1 - sFeePct) = totalInvestmentHtg + fixedFeesHtg
    const denom = qty.mul(new Decimal(1).minus(sFeePct));
    const breakEvenHtg = denom.gt(0)
      ? totalInvestmentHtg.plus(fixedFeesHtg).div(denom)
      : new Decimal(0);

    const verdict: "PROFIT" | "LOSS" | "BREAKEVEN" = netProfitHtg.gt("0.01")
      ? "PROFIT"
      : netProfitHtg.lt("-0.01")
        ? "LOSS"
        : "BREAKEVEN";

    const targets = [1, 2, 3, 5, 8, 10].map((pct) => {
      const desiredProfit = totalInvestmentHtg.mul(pct).div(100);
      const targetPriceHtg = denom.gt(0)
        ? totalInvestmentHtg.plus(fixedFeesHtg).plus(desiredProfit).div(denom)
        : new Decimal(0);
      return {
        pct,
        priceHtg: targetPriceHtg.toFixed(2),
        profitHtg: desiredProfit.toFixed(2),
      };
    });

    return {
      qty,
      effectiveBuyPriceHtg,
      effectiveSellPriceHtg,
      totalInvestmentHtg,
      grossSaleHtg,
      totalExpensesHtg,
      netProfitHtg,
      profitPerUsdtHtg,
      marginPct,
      breakEvenHtg,
      verdict,
      targets,
    };
  }, [
    mode,
    usdtAmount,
    buyPrice,
    sellPrice,
    currency,
    rateToHtg,
    buyFeePct,
    sellFeePct,
    bankFeeHtg,
    otherExpenseHtg,
    avgInventoryCost,
  ]);

  async function handleSaveSellOrder() {
    setSaving(true);
    setSavedMsg(null);
    const entry = {
      id: `CALC-${Date.now()}`,
      date: new Date().toISOString(),
      usdt: usdtAmount,
      buyHtg: result.effectiveBuyPriceHtg.toFixed(2),
      sellHtg: result.effectiveSellPriceHtg.toFixed(2),
      expensesHtg: result.totalExpensesHtg.toFixed(2),
      netProfitHtg: result.netProfitHtg.toFixed(2),
      marginPct: result.marginPct.toFixed(2),
      verdict: result.verdict,
    };

    try {
      const next = [entry, ...localHistory].slice(0, 50);
      setLocalHistory(next);
      window.localStorage.setItem("p2p_calc_history", JSON.stringify(next));

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_number: entry.id,
          trade_type: "SELL",
          original_fiat: currency,
          asset_amount: usdtAmount,
          original_unit_price: sellPrice,
          original_total_price: (Number(usdtAmount) * Number(sellPrice)).toFixed(2),
          exchange_rate_to_htg: currency === "HTG" ? "1" : rateToHtg,
          commission_fiat_htg: result.totalExpensesHtg.toFixed(2),
          order_status: "PENDING",
          notes: "Registrada desde la Calculadora P2P",
        }),
      });
      if (res.ok) {
        setSavedMsg("Cálculo guardado localmente y como orden PENDIENTE en tu cuenta.");
      } else {
        setSavedMsg("Cálculo guardado en tu historial local (sin necesidad de login).");
      }
    } catch {
      setSavedMsg("Cálculo guardado en tu historial local.");
    } finally {
      setSaving(false);
    }
  }

  const verdictStyles =
    result.verdict === "PROFIT"
      ? "border-emerald-500/40 bg-emerald-500/10"
      : result.verdict === "LOSS"
        ? "border-red-500/40 bg-red-500/10"
        : "border-amber-500/40 bg-amber-500/10";

  const verdictText =
    result.verdict === "PROFIT"
      ? "text-emerald-400"
      : result.verdict === "LOSS"
        ? "text-red-400"
        : "text-amber-400";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Calculator className="h-6 w-6 text-emerald-400" />
          Calculadora de Ganancia / Pérdida P2P
        </h1>
        <p className="text-sm text-slate-400">
          Calcula al instante si vas a <strong className="text-emerald-400">ganar</strong> o{" "}
          <strong className="text-red-400">perder</strong> antes de ejecutar cualquier operación
        </p>
      </div>

      {/* Mode Switch */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setMode("cycle")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
            mode === "cycle"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
              : "bg-slate-900/70 border-slate-700/70 text-slate-400 hover:text-white"
          }`}
        >
          Simular Compra → Venta
        </button>
        <button
          onClick={() => setMode("inventory")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
            mode === "inventory"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
              : "bg-slate-900/70 border-slate-700/70 text-slate-400 hover:text-white"
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Evaluar Venta vs Mi Inventario Real
        </button>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Panel */}
        <div className="lg:col-span-6 fintech-card p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
            Datos de la operación
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Cantidad USDT</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="fintech-input w-full text-base font-semibold"
                value={usdtAmount}
                onChange={(e) => setUsdtAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Moneda</label>
              <select
                className="fintech-input w-full"
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value)}
              >
                <option value="HTG">HTG (Gourde)</option>
                <option value="MXN">MXN (Peso MX) / HTG</option>
                <option value="USD">USD (Dólar) / HTG</option>
                <option value="DOP">DOP (Peso RD) / HTG</option>
              </select>
            </div>
          </div>

          {currency !== "HTG" && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Tasa de cambio (1 {currency} = ? HTG)
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                placeholder={currency === "MXN" ? "Ej: 6.50" : "Ej: 132.00"}
                className="fintech-input w-full"
                value={rateToHtg}
                onChange={(e) => setRateToHtg(e.target.value)}
              />
            </div>
          )}

          {/* Smart Auto-Sell Control */}
          <div className="p-3.5 rounded-xl bg-emerald-500/8 border border-emerald-500/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-400">
                ⚡ Venta Automática Inteligente
              </span>
              <button
                type="button"
                onClick={() => setAutoSell((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  autoSell
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-800 text-slate-300 border-slate-700"
                }`}
              >
                {autoSell ? "AUTO: ON" : "MANUAL"}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">Margen deseado:</span>
              {["1", "2", "3", "5", "8"].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setTargetMarginPct(pct);
                    setAutoSell(true);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    autoSell && targetMarginPct === pct
                      ? "bg-emerald-500/25 border-emerald-400 text-emerald-300"
                      : "bg-slate-900 border-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  +{pct}%
                </button>
              ))}
              <input
                type="number"
                step="0.1"
                min="0"
                className="fintech-input w-16 py-0.5 px-2 text-xs text-center"
                value={targetMarginPct}
                onChange={(e) => {
                  setTargetMarginPct(e.target.value);
                  setAutoSell(true);
                }}
              />
              <span className="text-[11px] text-slate-400">%</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {mode === "inventory"
                  ? "Costo Prom. Inventario (HTG)"
                  : `Precio Compra (${currency}/USDT)`}
              </label>
              {mode === "inventory" ? (
                <div className="fintech-input w-full bg-slate-900/90 text-sky-400 font-semibold">
                  {loadingInv
                    ? "Cargando..."
                    : avgInventoryCost && Number(avgInventoryCost) > 0
                      ? formatHTG(avgInventoryCost)
                      : "Sin inventario aún"}
                </div>
              ) : (
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="fintech-input w-full text-base font-semibold"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                />
              )}
              {mode === "inventory" && availableInventory && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Disponible: {formatUSDT(availableInventory)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Precio Venta ({currency}/USDT) {autoSell && <span className="text-emerald-400">· Auto</span>}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={`fintech-input w-full text-base font-semibold ${autoSell ? "border-emerald-500/50 text-emerald-300" : ""}`}
                value={sellPrice}
                onChange={(e) => {
                  setAutoSell(false);
                  setSellPrice(e.target.value);
                }}
              />
              {currency !== "HTG" && Number(rateToHtg) > 0 && (
                <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  Equivale a: <strong className="text-white">{formatHTG(result.effectiveSellPriceHtg.toFixed(2))}</strong> / USDT
                </p>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80">
            <p className="text-xs font-medium text-slate-400 mb-3">
              Comisiones y Gastos (opcional)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Comisión Binance Compra (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="fintech-input w-full"
                  value={buyFeePct}
                  onChange={(e) => setBuyFeePct(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Comisión Binance Venta (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="fintech-input w-full"
                  value={sellFeePct}
                  onChange={(e) => setSellFeePct(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Comisión MonCash / Banco (HTG)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="fintech-input w-full"
                  value={bankFeeHtg}
                  onChange={(e) => setBankFeeHtg(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Otros gastos (HTG)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="fintech-input w-full"
                  value={otherExpenseHtg}
                  onChange={(e) => setOtherExpenseHtg(e.target.value)}
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleSaveSellOrder}
            disabled={saving}
            className="fintech-btn-secondary w-full text-xs"
          >
            {saving ? "Guardando..." : "Guardar como orden PENDIENTE en historial"}
          </button>
        </div>

        {/* Verdict Panel */}
        <div className="lg:col-span-6 space-y-5">
          <div className={`rounded-2xl border p-6 ${verdictStyles}`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`text-xs font-bold uppercase tracking-widest ${verdictText}`}>
                {result.verdict === "PROFIT"
                  ? "VAS A GANAR"
                  : result.verdict === "LOSS"
                    ? "VAS A PERDER"
                    : "PUNTO DE EQUILIBRIO"}
              </span>
              {result.verdict === "PROFIT" ? (
                <TrendingUp className="h-6 w-6 text-emerald-400" />
              ) : result.verdict === "LOSS" ? (
                <TrendingDown className="h-6 w-6 text-red-400" />
              ) : (
                <Minus className="h-6 w-6 text-amber-400" />
              )}
            </div>

            <div className={`text-4xl font-extrabold tracking-tight tabular-nums ${verdictText}`}>
              {result.netProfitHtg.gt(0) ? "+" : ""}
              {formatHTG(result.netProfitHtg.toFixed(2))}
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300">
              <span>
                Margen: <strong className={verdictText}>{formatPercent(result.marginPct.toFixed(2))}</strong>
              </span>
              <span>
                Por USDT: <strong className={verdictText}>{formatHTG(result.profitPerUsdtHtg.toFixed(2))}</strong>
              </span>
            </div>
          </div>

          <div className="fintech-card p-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Inversión Total (Costo)</span>
              <span className="font-semibold text-white tabular-nums">
                {formatHTG(result.totalInvestmentHtg.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Ingreso Bruto Venta</span>
              <span className="font-semibold text-white tabular-nums">
                {formatHTG(result.grossSaleHtg.toFixed(2))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Total Comisiones y Gastos</span>
              <span className="font-semibold text-red-400 tabular-nums">
                -{formatHTG(result.totalExpensesHtg.toFixed(2))}
              </span>
            </div>
            <div className="pt-3 border-t border-slate-800 flex justify-between items-center gap-2">
              <span className="text-slate-300 flex items-center gap-1.5 text-xs">
                <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                Precio mínimo para NO perder (Equilibrio)
              </span>
              <div className="text-right">
                <span className="font-bold text-amber-400 tabular-nums block">
                  {formatHTG(result.breakEvenHtg.toFixed(2))} / USDT
                </span>
                {currency !== "HTG" && Number(rateToHtg) > 0 && (
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    ({result.breakEvenHtg.div(rateToHtg).toFixed(2)} {currency} / USDT)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Target Prices Table */}
          <div className="fintech-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Precios de venta sugeridos según tu margen deseado
              </h3>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-900/70 text-slate-400">
                <tr>
                  <th className="px-4 py-2 text-left">Margen objetivo</th>
                  <th className="px-4 py-2 text-right">Precio de venta (HTG/USDT)</th>
                  <th className="px-4 py-2 text-right">Ganancia neta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {result.targets.map((t) => (
                  <tr key={t.pct} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2 font-semibold text-emerald-400">+{t.pct}%</td>
                    <td className="px-4 py-2 text-right tabular-nums text-white">
                      {formatHTG(t.priceHtg)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-emerald-400">
                      +{formatHTG(t.profitHtg)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Saved Local History */}
      {localHistory.length > 0 && (
        <div className="fintech-card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Cálculos guardados ({localHistory.length})
            </h3>
            <button
              onClick={() => {
                setLocalHistory([]);
                window.localStorage.removeItem("p2p_calc_history");
              }}
              className="text-[11px] text-slate-500 hover:text-red-400"
            >
              Limpiar
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-900/70 text-slate-400">
                <tr>
                  <th className="px-4 py-2 text-left">Fecha</th>
                  <th className="px-4 py-2 text-right">USDT</th>
                  <th className="px-4 py-2 text-right">Compra</th>
                  <th className="px-4 py-2 text-right">Venta</th>
                  <th className="px-4 py-2 text-right">Gastos</th>
                  <th className="px-4 py-2 text-right">Resultado</th>
                  <th className="px-4 py-2 text-right">Margen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {localHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2 text-slate-400 whitespace-nowrap">
                      {new Date(h.date).toLocaleString("es-DO")}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-white">{h.usdt}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-300">{formatHTG(h.buyHtg)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-300">{formatHTG(h.sellHtg)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-red-400">{formatHTG(h.expensesHtg)}</td>
                    <td
                      className={`px-4 py-2 text-right tabular-nums font-bold ${
                        h.verdict === "PROFIT"
                          ? "text-emerald-400"
                          : h.verdict === "LOSS"
                            ? "text-red-400"
                            : "text-amber-400"
                      }`}
                    >
                      {h.verdict === "PROFIT" ? "+" : ""}
                      {formatHTG(h.netProfitHtg)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-slate-300">
                      {formatPercent(h.marginPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
