import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: "default" | "positive" | "negative" | "warning" | "info";
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "default",
}: StatCardProps) {
  const toneClass =
    tone === "positive"
      ? "text-emerald-400"
      : tone === "negative"
        ? "text-red-400"
        : tone === "warning"
          ? "text-amber-400"
          : tone === "info"
            ? "text-sky-400"
            : "text-white";

  const iconBg =
    tone === "positive"
      ? "bg-emerald-500/12 text-emerald-400 border-emerald-500/20"
      : tone === "negative"
        ? "bg-red-500/12 text-red-400 border-red-500/20"
        : tone === "warning"
          ? "bg-amber-500/12 text-amber-400 border-amber-500/20"
          : tone === "info"
            ? "bg-sky-500/12 text-sky-400 border-sky-500/20"
            : "bg-slate-800/80 text-slate-300 border-slate-700/60";

  return (
    <div className="fintech-card p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </p>
        {Icon && (
          <div
            className={cn(
              "h-8 w-8 rounded-lg border flex items-center justify-center shrink-0",
              iconBg
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div>
        <div className={cn("text-xl sm:text-2xl font-bold tracking-tight tabular-nums", toneClass)}>
          {value}
        </div>
        {sublabel && (
          <p className="text-xs text-slate-500 mt-1">{sublabel}</p>
        )}
      </div>
    </div>
  );
}
