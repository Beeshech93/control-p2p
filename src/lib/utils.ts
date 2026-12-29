import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import Decimal from "decimal.js";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toDecimal(value: string | number | Decimal | null | undefined): Decimal {
  if (value === null || value === undefined || value === "") {
    return new Decimal(0);
  }
  try {
    return new Decimal(value);
  } catch {
    return new Decimal(0);
  }
}

export function formatHTG(value: string | number | null | undefined, compact = false): string {
  const num = toDecimal(value).toNumber();
  if (!Number.isFinite(num)) return "0.00 HTG";
  if (compact && Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(2)}M HTG`;
  }
  if (compact && Math.abs(num) >= 1_000) {
    return `${(num / 1_000).toFixed(1)}K HTG`;
  }
  return `${new Intl.NumberFormat("es-HT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)} HTG`;
}

export function formatUSDT(value: string | number | null | undefined): string {
  const num = toDecimal(value).toNumber();
  if (!Number.isFinite(num)) return "0.00 USDT";
  return `${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(num)} USDT`;
}

export function formatPercent(value: string | number | null | undefined): string {
  const num = toDecimal(value).toNumber();
  if (!Number.isFinite(num)) return "0.00%";
  const sign = num > 0 ? "+" : "";
  return `${sign}${num.toFixed(2)}%`;
}

export function formatDateTime(value: string | null | undefined, locale = "es"): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const intlLocale = locale === "en" ? "en-US" : locale === "ht" ? "fr-HT" : "es-DO";
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateShort(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().slice(0, 10);
}

export function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
