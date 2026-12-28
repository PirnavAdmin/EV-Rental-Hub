import { createPortal } from "react-dom";
import { Printer, FileDown } from "lucide-react";

export interface PrintSectionRow {
  label: string;
  value: string;
}

export interface PrintableDocumentData {
  title: string;
  subtitle: string;
  referenceId: string;
  status?: string | null;
  rows: PrintSectionRow[];
  disclaimer: string;
}

export function triggerPrint(doc: PrintableDocumentData) {
  const existing = document.getElementById("cw-print-root");
  existing?.remove();

  const root = document.createElement("div");
  root.id = "cw-print-root";
  root.className = "cw-print-sheet";

  const rowsHtml = doc.rows
    .filter((r) => r.value)
    .map(
      (r) =>
        `<div class="cw-print-row"><span>${esc(r.label)}</span><strong>${esc(r.value)}</strong></div>`,
    )
    .join("");

  root.innerHTML = `
    <div class="cw-print-header">
      <div>
        <div class="cw-print-brand">EV RENTAL HUB</div>
        <div class="cw-print-sub">${esc(doc.subtitle)}</div>
      </div>
      <div class="cw-print-ref">
        <strong>${esc(doc.title)}</strong>
        <span>Ref: ${esc(doc.referenceId)}</span>
        ${doc.status ? `<span>Status: ${esc(doc.status)}</span>` : ""}
      </div>
    </div>
    <div class="cw-print-table">${rowsHtml}</div>
    <div class="cw-print-footer">
      <p>${esc(doc.disclaimer)}</p>
      <p>Printed ${esc(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))} IST</p>
    </div>
  `;

  document.body.appendChild(root);
  document.body.classList.add("cw-printing");

  const cleanup = () => {
    document.body.classList.remove("cw-printing");
    root.remove();
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  // Fallback cleanup if afterprint doesn't fire in some browsers
  window.setTimeout(cleanup, 1500);
}

function esc(value: string) {
  return value.replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return map[c] ?? c;
  });
}

export function PrintActionButtons({
  doc,
  label = "Summary",
}: {
  doc: PrintableDocumentData;
  label?: string;
}) {
  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => triggerPrint(doc)}
      >
        <Printer size={13} aria-hidden="true" /> Print {label}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => triggerPrint(doc)}
        title="Use your browser Print dialog and select 'Save as PDF'"
      >
        <FileDown size={13} aria-hidden="true" /> Save {label} as PDF
      </button>
    </>
  );
}

// Keep unused portal import tidy for potential extensions
export { createPortal };
