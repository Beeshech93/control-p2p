import type { Locale } from "./types";

export interface Dictionary {
  appName: string;
  tagline: string;
  nav: {
    dashboard: string;
    binance: string;
    transactions: string;
    buys: string;
    sells: string;
    capital: string;
    inventory: string;
    accounting: string;
    banks: string;
    expenses: string;
    analytics: string;
    reports: string;
    settings: string;
    security: string;
    logout: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    add: string;
    export: string;
    syncNow: string;
    noData: string;
    search: string;
    status: string;
    date: string;
    amount: string;
    actions: string;
    configured: string;
    notConfigured: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    totalCapital: string;
    availableHtg: string;
    availableUsdt: string;
    inventoryValuation: string;
    capitalInvested: string;
    pendingCapital: string;
    totalPurchases: string;
    totalSales: string;
    grossProfit: string;
    netProfit: string;
    totalExpenses: string;
    avgBuyPrice: string;
    avgSalePrice: string;
    profitMargin: string;
    completedTx: string;
    pendingTx: string;
    syncStatus: string;
  };
}

const es: Dictionary = {
  appName: "P2P CONTROL HTG",
  tagline: "Gestión financiera privada para operaciones Binance P2P",
  nav: {
    dashboard: "Panel Principal",
    binance: "Conexión Binance",
    transactions: "Historial P2P",
    buys: "Operaciones COMPRA",
    sells: "Operaciones VENTA",
    capital: "Gestión de Capital",
    inventory: "Inventario USDT",
    accounting: "Contabilidad HTG",
    banks: "Cuentas Bancarias",
    expenses: "Gastos Operativos",
    analytics: "Analítica Financiera",
    reports: "Reportes y Exportación",
    settings: "Configuración",
    security: "Seguridad y Auditoría",
    logout: "Cerrar Sesión",
  },
  common: {
    loading: "Cargando...",
    save: "Guardar",
    cancel: "Cancelar",
    delete: "Eliminar",
    edit: "Editar",
    add: "Registrar",
    export: "Exportar",
    syncNow: "Sincronizar Ahora",
    noData: "Sin datos registrados todavía",
    search: "Buscar...",
    status: "Estado",
    date: "Fecha",
    amount: "Monto",
    actions: "Acciones",
    configured: "Configurado",
    notConfigured: "Sin configurar",
  },
  dashboard: {
    title: "Panel Financiero",
    subtitle: "Control real en HTG e inventario USDT (costo promedio ponderado)",
    totalCapital: "Capital Total (HTG)",
    availableHtg: "HTG Disponible",
    availableUsdt: "USDT Disponible",
    inventoryValuation: "Valuación Inventario USDT",
    capitalInvested: "Capital Invertido",
    pendingCapital: "Capital Comprometido",
    totalPurchases: "Total Compras",
    totalSales: "Total Ventas",
    grossProfit: "Ganancia Bruta",
    netProfit: "Ganancia Neta",
    totalExpenses: "Gastos Totales",
    avgBuyPrice: "Precio Prom. Compra",
    avgSalePrice: "Precio Prom. Venta",
    profitMargin: "Margen de Ganancia",
    completedTx: "Órdenes Completadas",
    pendingTx: "Órdenes Pendientes",
    syncStatus: "Estado Binance",
  },
};

const en: Dictionary = {
  appName: "P2P CONTROL HTG",
  tagline: "Private financial management for Binance P2P operations",
  nav: {
    dashboard: "Dashboard",
    binance: "Binance Connection",
    transactions: "P2P History",
    buys: "BUY Operations",
    sells: "SELL Operations",
    capital: "Capital Management",
    inventory: "USDT Inventory",
    accounting: "HTG Accounting",
    banks: "Bank Accounts",
    expenses: "Expenses",
    analytics: "Financial Analytics",
    reports: "Reports & Export",
    settings: "Settings",
    security: "Security & Audit",
    logout: "Sign Out",
  },
  common: {
    loading: "Loading...",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    add: "Add",
    export: "Export",
    syncNow: "Sync Now",
    noData: "No records yet",
    search: "Search...",
    status: "Status",
    date: "Date",
    amount: "Amount",
    actions: "Actions",
    configured: "Configured",
    notConfigured: "Not configured",
  },
  dashboard: {
    title: "Financial Dashboard",
    subtitle: "Real HTG control & USDT inventory (weighted-average cost)",
    totalCapital: "Total Capital (HTG)",
    availableHtg: "Available HTG",
    availableUsdt: "Available USDT",
    inventoryValuation: "USDT Inventory Valuation",
    capitalInvested: "Capital Invested",
    pendingCapital: "Pending Capital",
    totalPurchases: "Total Purchases",
    totalSales: "Total Sales",
    grossProfit: "Gross Profit",
    netProfit: "Net Profit",
    totalExpenses: "Total Expenses",
    avgBuyPrice: "Avg Buy Price",
    avgSalePrice: "Avg Sale Price",
    profitMargin: "Profit Margin",
    completedTx: "Completed Orders",
    pendingTx: "Pending Orders",
    syncStatus: "Binance Status",
  },
};

const ht: Dictionary = {
  appName: "P2P CONTROL HTG",
  tagline: "Jesyon finansye prive pou operasyon Binance P2P",
  nav: {
    dashboard: "Tablo Bò",
    binance: "Koneksyon Binance",
    transactions: "Istorik P2P",
    buys: "Operasyon ACHTE",
    sells: "Operasyon VANN",
    capital: "Jesyon Kapital",
    inventory: "Envantè USDT",
    accounting: "Kontabilite HTG",
    banks: "Kont Bankè",
    expenses: "Depans",
    analytics: "Analiz Finansye",
    reports: "Rapò ak Ekspòtasyon",
    settings: "Paramèt",
    security: "Sekirite ak Odit",
    logout: "Dekonekte",
  },
  common: {
    loading: "Chajman...",
    save: "Anrejistre",
    cancel: "Anile",
    delete: "Efase",
    edit: "Modifye",
    add: "Ajoute",
    export: "Ekspòte",
    syncNow: "Senkronize Kounye a",
    noData: "Pa gen done pou kounye a",
    search: "Chèche...",
    status: "Estati",
    date: "Dat",
    amount: "Montan",
    actions: "Aksyon",
    configured: "Konfigire",
    notConfigured: "Pa konfigire",
  },
  dashboard: {
    title: "Tablo Finansye",
    subtitle: "Kontwòl reyèl nan HTG ak envantè USDT (mwayèn pondere)",
    totalCapital: "Kapital Total (HTG)",
    availableHtg: "HTG Disponib",
    availableUsdt: "USDT Disponib",
    inventoryValuation: "Valè Envantè USDT",
    capitalInvested: "Kapital Envesti",
    pendingCapital: "Kapital An Atant",
    totalPurchases: "Total Acha",
    totalSales: "Total Lavant",
    grossProfit: "Pwofi Brit",
    netProfit: "Pwofi Nèt",
    totalExpenses: "Total Depans",
    avgBuyPrice: "Pri Mwayen Acha",
    avgSalePrice: "Pri Mwayen Lavant",
    profitMargin: "Marge Pwofi",
    completedTx: "Lòd Fini",
    pendingTx: "Lòd An Atant",
    syncStatus: "Estati Binance",
  },
};

const dictionaries: Record<Locale, Dictionary> = { es, en, ht };

export function getDictionary(locale: Locale = "es"): Dictionary {
  return dictionaries[locale] ?? dictionaries.es;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendiente",
  TRADING: "En proceso",
  BUYER_PAYED: "Pagado por comprador",
  DISTRIBUTING: "Distribuyendo",
  COMPLETED: "Completada",
  IN_APPEAL: "En disputa",
  CANCELLED: "Cancelada",
  CANCELLED_BY_SYSTEM: "Cancelada (Sistema)",
};

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  BANK_FEE: "Comisión bancaria",
  BINANCE_FEE: "Comisión Binance",
  TRANSFER_FEE: "Costo de transferencia",
  INTERNET_TELECOM: "Internet / Telecomunicaciones",
  TRANSPORT: "Transporte",
  EXCHANGE_SPREAD: "Diferencia cambiaria",
  SOFTWARE: "Software / Herramientas",
  OTHER: "Otro",
};
