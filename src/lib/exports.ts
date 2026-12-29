import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { csvEscape } from "./utils";

export interface ReportExportRow {
  order_number: string;
  date: string;
  trade_type: string;
  status: string;
  asset: string;
  asset_amount: string;
  original_fiat: string;
  original_total_price: string;
  exchange_rate_to_htg: string;
  total_price_htg: string;
  unit_price_htg: string;
  realized_profit_htg: string;
}

export interface ReportSummaryExport {
  periodLabel: string;
  totalPurchasesHtg: string;
  totalSalesHtg: string;
  totalUsdtTraded: string;
  totalVolumeHtg: string;
  grossProfitHtg: string;
  expensesHtg: string;
  netProfitHtg: string;
  avgBuyPriceHtg: string;
  avgSalePriceHtg: string;
  profitMarginPct: string;
}

export function generateCsvContent(rows: ReportExportRow[]): string {
  const headers = [
    "Orden",
    "Fecha",
    "Tipo",
    "Estado",
    "Activo",
    "Cantidad",
    "Fiat Original",
    "Total Original",
    "Tasa a HTG",
    "Total HTG",
    "Precio Unitario HTG",
    "Ganancia Realizada HTG",
  ];

  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) =>
      [
        r.order_number,
        r.date,
        r.trade_type,
        r.status,
        r.asset,
        r.asset_amount,
        r.original_fiat,
        r.original_total_price,
        r.exchange_rate_to_htg,
        r.total_price_htg,
        r.unit_price_htg,
        r.realized_profit_htg,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  return "\uFEFF" + lines.join("\r\n");
}

export async function generateExcelBuffer(
  summary: ReportSummaryExport,
  rows: ReportExportRow[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "P2P Control HTG";
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet("Resumen Financiero");
  summarySheet.columns = [
    { header: "Indicador", key: "metric", width: 32 },
    { header: "Valor", key: "value", width: 28 },
  ];
  summarySheet.addRows([
    { metric: "Período", value: summary.periodLabel },
    { metric: "Total Compras (HTG)", value: summary.totalPurchasesHtg },
    { metric: "Total Ventas (HTG)", value: summary.totalSalesHtg },
    { metric: "Total USDT Operado", value: summary.totalUsdtTraded },
    { metric: "Volumen Total (HTG)", value: summary.totalVolumeHtg },
    { metric: "Ganancia Bruta (HTG)", value: summary.grossProfitHtg },
    { metric: "Gastos Totales (HTG)", value: summary.expensesHtg },
    { metric: "Ganancia Neta (HTG)", value: summary.netProfitHtg },
    { metric: "Precio Prom. Compra (HTG)", value: summary.avgBuyPriceHtg },
    { metric: "Precio Prom. Venta (HTG)", value: summary.avgSalePriceHtg },
    { metric: "Rentabilidad Neta (%)", value: `${summary.profitMarginPct}%` },
  ]);

  const txSheet = workbook.addWorksheet("Operaciones P2P");
  txSheet.columns = [
    { header: "Orden", key: "order_number", width: 24 },
    { header: "Fecha", key: "date", width: 14 },
    { header: "Tipo", key: "trade_type", width: 10 },
    { header: "Estado", key: "status", width: 16 },
    { header: "Activo", key: "asset", width: 8 },
    { header: "Cantidad", key: "asset_amount", width: 16 },
    { header: "Fiat Original", key: "original_fiat", width: 12 },
    { header: "Total Original", key: "original_total_price", width: 16 },
    { header: "Tasa a HTG", key: "exchange_rate_to_htg", width: 14 },
    { header: "Total HTG", key: "total_price_htg", width: 18 },
    { header: "Precio Unit. HTG", key: "unit_price_htg", width: 18 },
    { header: "Ganancia HTG", key: "realized_profit_htg", width: 18 },
  ];
  txSheet.addRows(rows);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generatePdfBuffer(
  summary: ReportSummaryExport,
  rows: ReportExportRow[]
): Buffer {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.setFillColor(10, 15, 30);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text("P2P CONTROL HTG — Reporte Financiero", 40, 32);
  doc.setFontSize(10);
  doc.setTextColor(160, 174, 192);
  doc.text(`Período: ${summary.periodLabel}  |  Generado: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, 40, 50);

  autoTable(doc, {
    startY: 82,
    head: [["Indicador Financiero", "Valor", "Indicador Financiero", "Valor"]],
    body: [
      ["Total Compras", `${summary.totalPurchasesHtg} HTG`, "Total Ventas", `${summary.totalSalesHtg} HTG`],
      ["Total USDT Operado", `${summary.totalUsdtTraded} USDT`, "Volumen Total", `${summary.totalVolumeHtg} HTG`],
      ["Ganancia Bruta", `${summary.grossProfitHtg} HTG`, "Gastos Totales", `${summary.expensesHtg} HTG`],
      ["Ganancia Neta", `${summary.netProfitHtg} HTG`, "Rentabilidad Neta", `${summary.profitMarginPct}%`],
      ["Precio Prom. Compra", `${summary.avgBuyPriceHtg} HTG`, "Precio Prom. Venta", `${summary.avgSalePriceHtg} HTG`],
    ],
    theme: "grid",
    headStyles: { fillColor: [16, 185, 129], textColor: 255 },
    styles: { fontSize: 9 },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200;

  autoTable(doc, {
    startY: lastY + 20,
    head: [["Orden", "Fecha", "Tipo", "Estado", "Cantidad", "Fiat", "Tasa HTG", "Total HTG", "Unit. HTG", "Ganancia HTG"]],
    body: rows.map((r) => [
      r.order_number,
      r.date,
      r.trade_type,
      r.status,
      r.asset_amount,
      r.original_fiat,
      r.exchange_rate_to_htg,
      r.total_price_htg,
      r.unit_price_htg,
      r.realized_profit_htg,
    ]),
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    styles: { fontSize: 7.5 },
  });

  const output = doc.output("arraybuffer");
  return Buffer.from(output);
}
