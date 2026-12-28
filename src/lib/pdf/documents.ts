import type { jsPDF as JsPdf } from "jspdf";

/**
 * Client-side PDF documents for parents and guardians: report card, invoice and
 * statement of account.
 *
 * These are generated in the browser from data the guardian has already been
 * authorised to read by row-level security — the PDF is a rendering of that
 * response, never a new data path. No school figure is invented here: every
 * line comes from the API payload.
 */

const SCHOOL = "UPWA International Schools";
const NAVY: [number, number, number] = [27, 42, 74];
const ORANGE: [number, number, number] = [234, 120, 26];
const INK: [number, number, number] = [26, 26, 26];
const MUTED: [number, number, number] = [90, 100, 112];
const RULE: [number, number, number] = [210, 216, 224];
const ZEBRA: [number, number, number] = [246, 248, 250];

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 16;
const CONTENT = PAGE_WIDTH - MARGIN * 2;

export type ChildSummary = {
  admission_number: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
};

export type InvoiceSummary = {
  invoice_number: string;
  total_amount: number | string;
  amount_paid: number | string;
  status: string;
  due_date: string | null;
};

export type ReportCardPayload = {
  reference: string;
  version: number;
  issuedAt: string;
  snapshot: {
    issuer: string;
    division: string;
    student: { admissionNumber: string; name: string; dateOfBirth: string | null };
    session: string;
    term: string;
    scores: {
      subject: string;
      component: string;
      maximum: number | null;
      score: number | null;
      developmentalLevel: string | null;
      scoreState: string;
    }[];
    subjectResults: { subject: string; code: string; percentage: number | null }[];
    total: number | null;
    grade: string | null;
    gradeLabel: string | null;
    gradeRemark: string | null;
  };
};

function money(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "NGN 0.00";
  return `NGN ${amount.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pupilName(child: ChildSummary): string {
  return [child.first_name, child.middle_name, child.last_name].filter(Boolean).join(" ");
}

function safeFile(parts: (string | number | null | undefined)[]): string {
  return (
    parts
      .filter((part) => part !== null && part !== undefined && String(part).trim() !== "")
      .map((part) => String(part).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, ""))
      .join("-") || "UPWA-document"
  ) + ".pdf";
}

async function newDocument(title: string): Promise<JsPdf> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title, author: SCHOOL, creator: "UPWA-ISMS" });
  return doc;
}

function pageHeader(doc: JsPdf, title: string, subtitle?: string): number {
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, PAGE_WIDTH, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(SCHOOL, MARGIN, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Managed on UPWA-ISMS · information the school holds on file", MARGIN, 19.5);

  doc.setFillColor(...ORANGE);
  doc.rect(0, 30, PAGE_WIDTH, 1.6, "F");

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(title, MARGIN, 42);

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(subtitle, MARGIN, 47.5);
    return 53;
  }
  return 47;
}

function keyValueGrid(doc: JsPdf, y: number, pairs: [string, string][]): number {
  const colWidth = CONTENT / 2;
  let row = 0;
  pairs.forEach(([label, value], index) => {
    const col = index % 2;
    if (col === 0 && index > 0) row += 1;
    const x = MARGIN + col * colWidth;
    const top = y + row * 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x, top);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(value, colWidth - 4);
    doc.text(lines.slice(0, 2), x, top + 4.6);
  });
  return y + row * 12 + 12;
}

type Column = { label: string; width: number; align?: "left" | "right" };

function tableHeader(doc: JsPdf, y: number, columns: Column[]): number {
  doc.setFillColor(...NAVY);
  doc.rect(MARGIN, y, CONTENT, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  let x = MARGIN + 2;
  columns.forEach((column) => {
    const textX = column.align === "right" ? x + column.width - 4 : x;
    doc.text(column.label.toUpperCase(), textX, y + 5.4, { align: column.align === "right" ? "right" : "left" });
    x += column.width;
  });
  return y + 8;
}

function drawTable(doc: JsPdf, startY: number, columns: Column[], rows: string[][]): number {
  let y = tableHeader(doc, startY, columns);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  rows.forEach((row, rowIndex) => {
    const wrapped = row.map((cell, index) => {
      const width = columns[index].width - 4;
      return doc.splitTextToSize(cell, width) as string[];
    });
    const height = Math.max(...wrapped.map((lines) => lines.length), 1) * 4.6 + 3.4;

    if (y + height > PAGE_HEIGHT - 30) {
      doc.addPage();
      y = tableHeader(doc, 20, columns);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
    }

    if (rowIndex % 2 === 1) {
      doc.setFillColor(...ZEBRA);
      doc.rect(MARGIN, y, CONTENT, height, "F");
    }

    let x = MARGIN + 2;
    const baseY = y + 5;
    wrapped.forEach((lines, index) => {
      doc.setTextColor(...INK);
      const column = columns[index];
      if (column.align === "right") {
        doc.text(lines[0] ?? "", x + column.width - 4, baseY, { align: "right" });
      } else {
        doc.text(lines, x, baseY);
      }
      x += column.width;
    });

    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, y + height, MARGIN + CONTENT, y + height);
    y += height;
  });

  return y;
}

function documentFooter(doc: JsPdf, notes: string[]) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, PAGE_HEIGHT - 24, MARGIN + CONTENT, PAGE_HEIGHT - 24);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    const generated = `Generated ${new Date().toLocaleString("en-NG")} from the records the school holds on file.`;
    doc.text(notes.length ? notes : [generated], MARGIN, PAGE_HEIGHT - 19);
    doc.text(`Page ${page} of ${pages}`, MARGIN + CONTENT, PAGE_HEIGHT - 19, { align: "right" });
  }
}

function summaryBand(doc: JsPdf, y: number, items: [string, string][]): number {
  const boxWidth = CONTENT / items.length;
  doc.setFillColor(243, 246, 249);
  doc.rect(MARGIN, y, CONTENT, 16, "F");
  items.forEach(([label, value], index) => {
    const x = MARGIN + index * boxWidth + 3;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x, y + 5.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(doc.splitTextToSize(value, boxWidth - 6).slice(0, 1), x, y + 11.5);
  });
  return y + 22;
}

/* ------------------------------------------------------------------ */
/* Report card                                                         */
/* ------------------------------------------------------------------ */

export async function downloadReportCardPdf(report: ReportCardPayload) {
  const { snapshot } = report;
  const doc = await newDocument(`Report card ${snapshot.student.admissionNumber} ${snapshot.term}`);
  let y = pageHeader(doc, "Student report card", `${snapshot.division} · ${snapshot.session} · ${snapshot.term}`);

  y = keyValueGrid(doc, y, [
    ["Student", snapshot.student.name],
    ["Admission number", snapshot.student.admissionNumber],
    ["Date of birth", snapshot.student.dateOfBirth ?? "—"],
    ["Issued", new Date(report.issuedAt).toLocaleDateString("en-NG")],
  ]);

  y = summaryBand(doc, y, [
    ["Overall average", snapshot.total === null ? "—" : `${snapshot.total.toFixed(2)} / 100`],
    ["Grade", snapshot.grade ? `${snapshot.grade}${snapshot.gradeLabel ? ` · ${snapshot.gradeLabel}` : ""}` : "—"],
    ["Report version", `v${report.version}`],
  ]);

  y = drawTable(
    doc,
    y,
    [
      { label: "Subject", width: 78 },
      { label: "Assessment breakdown", width: 68 },
      { label: "Weighted / 100", width: 32, align: "right" },
    ],
    snapshot.subjectResults.map((subject) => {
      const components = snapshot.scores
        .filter((score) => score.subject === subject.subject)
        .map((score) => {
          const value =
            score.scoreState === "ABSENT"
              ? "absent"
              : score.scoreState === "MISSING"
                ? "missing"
                : (score.developmentalLevel ?? (score.score === null ? "—" : String(score.score)));
          return `${score.component}: ${value}`;
        })
        .join(" · ");
      return [subject.subject, components || "—", subject.percentage === null ? "—" : subject.percentage.toFixed(2)];
    })
  );

  if (snapshot.gradeRemark) {
    y += 6;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(snapshot.gradeRemark, CONTENT), MARGIN, y);
    y += 8;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(`Verification reference ${report.reference}`, MARGIN, y + 4);
  doc.text("This document is valid only while its reference remains the current issued version.", MARGIN, y + 9);

  documentFooter(doc, [
    `Issuer: ${snapshot.issuer} · References are verifiable at /verify/${report.reference}`,
    "Printed copies are unofficial if the reference has since been superseded or revoked.",
  ]);

  doc.save(safeFile([SCHOOL, "Report-card", snapshot.student.admissionNumber, snapshot.session, snapshot.term]));
}

/* ------------------------------------------------------------------ */
/* Invoice                                                             */
/* ------------------------------------------------------------------ */

export async function downloadInvoicePdf(input: {
  child: ChildSummary;
  invoice: InvoiceSummary;
  sessionName: string;
  termName: string;
}) {
  const { child, invoice, sessionName, termName } = input;
  const doc = await newDocument(`Invoice ${invoice.invoice_number}`);
  let y = pageHeader(doc, "School fees invoice", `${sessionName} · ${termName}`);

  y = keyValueGrid(doc, y, [
    ["Pupil", pupilName(child)],
    ["Admission number", child.admission_number],
    ["Invoice number", invoice.invoice_number],
    ["Due date", invoice.due_date ?? "Not set"],
  ]);

  const total = Number(invoice.total_amount);
  const paid = Number(invoice.amount_paid);
  const balance = Math.max(total - paid, 0);

  y = drawTable(
    doc,
    y,
    [
      { label: "Description", width: 110 },
      { label: "Amount", width: 68, align: "right" },
    ],
    [
      ["Fees billed for this term", money(total)],
      ["Payments confirmed by the bursary", money(paid)],
      ["Outstanding balance", money(balance)],
    ]
  );

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(`Invoice status: ${invoice.status.replace(/_/g, " ").toLowerCase()}`, MARGIN, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(
    doc.splitTextToSize(
      "Only payments independently confirmed by the bursary reduce this balance. Paying into a school account does not by itself clear an invoice — always quote the reference issued with your payment instructions.",
      CONTENT
    ),
    MARGIN,
    y + 6
  );

  documentFooter(doc, ["This invoice is a statement of the school's records, not a receipt."]);
  doc.save(safeFile([SCHOOL, "Invoice", invoice.invoice_number, child.admission_number]));
}

/* ------------------------------------------------------------------ */
/* Statement of account                                                */
/* ------------------------------------------------------------------ */

export async function downloadStatementPdf(input: {
  child: ChildSummary;
  invoices: InvoiceSummary[];
  termLabelFor: (invoice: InvoiceSummary) => string;
}) {
  const { child, invoices, termLabelFor } = input;
  const doc = await newDocument(`Statement ${child.admission_number}`);
  let y = pageHeader(doc, "Statement of account", pupilName(child));

  const totalBilled = invoices.reduce((sum, invoice) => sum + Number(invoice.total_amount ?? 0), 0);
  const totalPaid = invoices.reduce((sum, invoice) => sum + Number(invoice.amount_paid ?? 0), 0);
  const balance = Math.max(totalBilled - totalPaid, 0);

  y = keyValueGrid(doc, y, [
    ["Pupil", pupilName(child)],
    ["Admission number", child.admission_number],
    ["Invoices on file", String(invoices.length)],
    ["Prepared", new Date().toLocaleDateString("en-NG")],
  ]);

  y = summaryBand(doc, y, [
    ["Total billed", money(totalBilled)],
    ["Confirmed paid", money(totalPaid)],
    ["Balance", money(balance)],
  ]);

  if (invoices.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    doc.text("No invoice is recorded for this pupil yet.", MARGIN, y + 4);
  } else {
    y = drawTable(
      doc,
      y,
      [
        { label: "Invoice", width: 44 },
        { label: "Period", width: 34 },
        { label: "Due", width: 26 },
        { label: "Billed", width: 30, align: "right" },
        { label: "Paid", width: 26, align: "right" },
        { label: "Balance", width: 18, align: "right" },
      ],
      invoices.map((invoice) => {
        const due = invoice.due_date ?? "—";
        const rowBalance = Math.max(Number(invoice.total_amount ?? 0) - Number(invoice.amount_paid ?? 0), 0);
        return [
          invoice.invoice_number,
          termLabelFor(invoice),
          due,
          money(invoice.total_amount),
          money(invoice.amount_paid),
          money(rowBalance),
        ];
      })
    );
  }

  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text(`Statement balance: ${money(balance)}`, MARGIN, y);

  documentFooter(doc, [
    "Figures follow the school's confirmed records only; pending payment claims are excluded until verified.",
    "Queries about a line on this statement should go to the bursary with the invoice number.",
  ]);
  doc.save(safeFile([SCHOOL, "Statement", child.admission_number]));
}
