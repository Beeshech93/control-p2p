import { cn } from "@/lib/utils";
import { ORDER_STATUS_LABELS } from "@/lib/i18n";

export function StatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  const styles =
    upper === "COMPLETED" || upper === "CONNECTED" || upper === "SUCCESS"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : upper === "CANCELLED" ||
          upper === "CANCELLED_BY_SYSTEM" ||
          upper === "ERROR" ||
          upper === "FAILED"
        ? "bg-red-500/15 text-red-400 border-red-500/30"
        : upper === "IN_APPEAL" || upper === "PARTIAL"
          ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
          : upper === "SYNCING" || upper === "RUNNING"
            ? "bg-sky-500/15 text-sky-400 border-sky-500/30"
            : "bg-slate-700/40 text-slate-300 border-slate-600/40";

  const label = ORDER_STATUS_LABELS[upper] ?? upper;

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap",
        styles
      )}
    >
      {label}
    </span>
  );
}
