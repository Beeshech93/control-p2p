"use client";

import { useEffect, useState } from "react";
import { Save, Settings } from "lucide-react";

export default function SettingsPage() {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [locale, setLocale] = useState<"es" | "en" | "ht">("es");
  const [syncInterval, setSyncInterval] = useState(15);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((json) => {
        setEmail(json.email || "");
        if (json.profile) {
          setFullName(json.profile.full_name || "");
          setLocale(json.profile.locale || "es");
          setSyncInterval(json.profile.sync_interval_minutes || 15);
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          locale,
          sync_interval_minutes: Number(syncInterval),
        }),
      });
      if (res.ok) {
        setSavedMsg("Configuración guardada correctamente.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-emerald-400" />
          Configuración
        </h1>
        <p className="text-sm text-slate-400">
          Preferencias de cuenta, idioma e intervalo de sincronización automática
        </p>
      </div>

      <form onSubmit={handleSave} className="fintech-card p-6 space-y-4">
        {savedMsg && (
          <div className="p-3 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-300">
            {savedMsg}
          </div>
        )}
        <div>
          <label className="block text-xs text-slate-400 mb-1">Correo electrónico</label>
          <input className="fintech-input w-full opacity-60" value={email} disabled />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Nombre completo</label>
          <input
            className="fintech-input w-full"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Idioma de la plataforma</label>
            <select
              className="fintech-input w-full"
              value={locale}
              onChange={(e) => setLocale(e.target.value as "es" | "en" | "ht")}
            >
              <option value="es">Español</option>
              <option value="en">English (preparado)</option>
              <option value="ht">Kreyòl Ayisyen (preparado)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Intervalo sincronización (minutos)
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              className="fintech-input w-full"
              value={syncInterval}
              onChange={(e) => setSyncInterval(Number(e.target.value))}
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Moneda contable principal</label>
          <input className="fintech-input w-full opacity-60" value="HTG — Haitian Gourde" disabled />
        </div>

        <button type="submit" disabled={saving} className="fintech-btn-primary inline-flex items-center gap-2">
          <Save className="h-4 w-4" />
          {saving ? "Guardando..." : "Guardar Cambios"}
        </button>
      </form>
    </div>
  );
}
