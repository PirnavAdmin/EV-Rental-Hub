import type { AdminReport } from "../../services/adminApi";

export type ReportFormat = "CSV" | "Excel" | "PDF";

export async function downloadReports(rows: AdminReport[], format: ReportFormat) {
  const headers = ["Report ID", "Rider", "Date", "Deliveries", "Pickups", "Distance (km)", "Earnings (INR)", "Rating"];
  const values = rows.map(r => [r.id, r.rider, r.date, r.deliveries, r.pickups, r.distance, r.earnings, r.rating]);
  const name = "evhub-work-reports";
  if (format === "Excel") {
    const { default: writeExcelFile } = await import("write-excel-file/browser");
    await writeExcelFile([headers, ...values], {
      columns: headers.map(() => ({ width: 20 })),
    }).toFile(name + ".xlsx");
    return;
  }
  if (format === "PDF") {
    const { jsPDF } = await import("jspdf");
    const { autoTable } = await import("jspdf-autotable");
    const doc = new jsPDF({ orientation: "landscape" });
    doc.text("EV Rental Hub | Work reports", 14, 16);
    autoTable(doc, { startY: 22, head: [headers], body: values,
      headStyles: { fillColor: [255, 204, 0], textColor: [20, 20, 20] } });
    doc.save(name + ".pdf");
    return;
  }
  const cell = (v: string | number) => {
    const safe = typeof v === "string" && /^\s*[=+@-]/.test(v) ? "'" + v : String(v);
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const csv = [headers, ...values].map(row => row.map(cell).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  link.download = name + ".csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
