import * as XLSX from 'xlsx';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  PageOrientation,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumnDef<T> {
  header: string;
  accessor: (row: T, index: number) => string | number;
  numeric?: boolean;
  width?: number;
}

export interface EnterpriseExportPayload<T> {
  fileNamePrefix: string;
  reportTitle: string;
  companyName: string;
  scopeLabel: string;
  summaryItems: Array<{ label: string; value: string | number }>;
  columns: ExportColumnDef<T>[];
  rows: T[];
  totalsRow?: Array<string | number>;
}

/** Neutralize spreadsheet formula injection when exporting untrusted string cells. */
function sanitizeFormulaCell(val: string | number): string | number {
  if (typeof val === 'number') return val;
  const s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formatDateStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function copyTableToClipboard<T>(payload: EnterpriseExportPayload<T>): Promise<number> {
  const headerLine = payload.columns.map((c) => c.header).join('\t');
  const dataLines = payload.rows.map((row, idx) =>
    payload.columns
      .map((col) => String(col.accessor(row, idx) ?? '').replace(/[\t\r\n]+/g, ' '))
      .join('\t')
  );
  const lines = [headerLine, ...dataLines];
  if (payload.totalsRow && payload.totalsRow.length === payload.columns.length) {
    lines.push(payload.totalsRow.map((v) => String(v ?? '')).join('\t'));
  }
  const tsv = lines.join('\n');

  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(tsv);
  } else {
    const ta = document.createElement('textarea');
    ta.value = tsv;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  return payload.rows.length;
}

export function exportToCsv<T>(payload: EnterpriseExportPayload<T>): void {
  const escapeCsv = (val: string | number): string => {
    const safe = String(sanitizeFormulaCell(val));
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const lines: string[] = [
    payload.columns.map((c) => escapeCsv(c.header)).join(','),
    ...payload.rows.map((row, idx) =>
      payload.columns.map((col) => escapeCsv(col.accessor(row, idx))).join(',')
    ),
  ];
  if (payload.totalsRow && payload.totalsRow.length === payload.columns.length) {
    lines.push(payload.totalsRow.map((v) => escapeCsv(v)).join(','));
  }

  // UTF-8 BOM preserves Bengali Unicode characters cleanly in Excel
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `${payload.fileNamePrefix}_${formatDateStamp()}.csv`);
}

export function exportToExcel<T>(payload: EnterpriseExportPayload<T>): void {
  const nowStr = new Date().toLocaleString();
  const sheetRows: Array<Array<string | number>> = [
    [payload.companyName || 'ISP Enterprise OSS/BSS'],
    [`${payload.reportTitle} (${payload.scopeLabel}) — Exported: ${nowStr}`],
    payload.summaryItems.map((s) => `${s.label}: ${s.value}`),
    [],
    payload.columns.map((c) => c.header),
    ...payload.rows.map((row, idx) =>
      payload.columns.map((col) => {
        const raw = col.accessor(row, idx);
        return col.numeric && typeof raw === 'number' ? raw : sanitizeFormulaCell(raw);
      })
    ),
  ];
  if (payload.totalsRow && payload.totalsRow.length === payload.columns.length) {
    sheetRows.push(payload.totalsRow.map((v) => (typeof v === 'number' ? v : sanitizeFormulaCell(v))));
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);

  // Auto-fit column widths across header + rows
  ws['!cols'] = payload.columns.map((col, colIdx) => {
    let maxLen = col.header.length;
    for (let r = 0; r < payload.rows.length; r += 1) {
      const valStr = String(col.accessor(payload.rows[r], r) ?? '');
      if (valStr.length > maxLen) maxLen = valStr.length;
    }
    if (payload.totalsRow && payload.totalsRow[colIdx] !== undefined) {
      maxLen = Math.max(maxLen, String(payload.totalsRow[colIdx]).length);
    }
    return { wch: Math.min(Math.max(maxLen + 4, col.width || 11), 42) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, payload.reportTitle.slice(0, 31));
  const arrayBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${payload.fileNamePrefix}_${formatDateStamp()}.xlsx`);
}

export async function exportToDocx<T>(payload: EnterpriseExportPayload<T>): Promise<void> {
  const nowStr = new Date().toLocaleString();
  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };

  const headerRow = new TableRow({
    tableHeader: true,
    children: payload.columns.map(
      (col) =>
        new TableCell({
          shading: { fill: '0F172A', type: ShadingType.CLEAR, color: 'auto' },
          borders: { top: borderStyle, bottom: borderStyle, left: borderStyle, right: borderStyle },
          children: [
            new Paragraph({
              alignment: col.numeric ? AlignmentType.RIGHT : AlignmentType.LEFT,
              children: [
                new TextRun({
                  text: col.header,
                  bold: true,
                  size: 16,
                  color: 'F8FAFC',
                  font: 'Calibri',
                }),
              ],
            }),
          ],
        })
    ),
  });

  const bodyRows = payload.rows.map((row, idx) => {
    const shade = idx % 2 === 1 ? 'F8FAFC' : 'FFFFFF';
    return new TableRow({
      children: payload.columns.map(
        (col) =>
          new TableCell({
            shading: { fill: shade, type: ShadingType.CLEAR, color: 'auto' },
            borders: { top: borderStyle, bottom: borderStyle, left: borderStyle, right: borderStyle },
            children: [
              new Paragraph({
                alignment: col.numeric ? AlignmentType.RIGHT : AlignmentType.LEFT,
                children: [
                  new TextRun({
                    text: String(col.accessor(row, idx) ?? ''),
                    size: 15,
                    color: '0F172A',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          })
      ),
    });
  });

  if (payload.totalsRow && payload.totalsRow.length === payload.columns.length) {
    bodyRows.push(
      new TableRow({
        children: payload.totalsRow.map(
          (val, idx) =>
            new TableCell({
              shading: { fill: 'E2E8F0', type: ShadingType.CLEAR, color: 'auto' },
              borders: { top: borderStyle, bottom: borderStyle, left: borderStyle, right: borderStyle },
              children: [
                new Paragraph({
                  alignment: payload.columns[idx]?.numeric ? AlignmentType.RIGHT : AlignmentType.LEFT,
                  children: [
                    new TextRun({
                      text: String(val ?? ''),
                      bold: true,
                      size: 16,
                      color: '0F172A',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            })
        ),
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 640, right: 640, bottom: 640, left: 640 },
          },
        },
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: `${payload.companyName || 'ISP Enterprise OSS/BSS'} — ${payload.reportTitle}`,
                bold: true,
                size: 28,
                color: '0F172A',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: `Export Scope: ${payload.scopeLabel}   |   Generated: ${nowStr}   |   Records: ${payload.rows.length}`,
                size: 18,
                color: '475569',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: payload.summaryItems.flatMap((item, i) => [
              new TextRun({ text: `${item.label}: `, bold: true, size: 17, color: '0F172A' }),
              new TextRun({
                text: `${item.value}${i < payload.summaryItems.length - 1 ? '    ·    ' : ''}`,
                size: 17,
                color: '0369A1',
              }),
            ]),
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...bodyRows],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${payload.fileNamePrefix}_${formatDateStamp()}.docx`);
}

export function exportToPdf<T>(payload: EnterpriseExportPayload<T>): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const nowStr = new Date().toLocaleString();

  // Branded Header Banner
  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setTextColor(248, 250, 252);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(payload.companyName || 'ISP Enterprise OSS/BSS', 30, 26);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`${payload.reportTitle}  ·  Scope: ${payload.scopeLabel}  ·  ${payload.rows.length} Records`, 30, 44);
  doc.text(`Generated: ${nowStr}`, pageWidth - 30, 26, { align: 'right' });

  // Summary strip
  const summaryLine = payload.summaryItems.map((s) => `${s.label}: ${s.value}`).join('   |   ');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(8.5);
  doc.text(summaryLine, 30, 82);

  const head = [payload.columns.map((c) => c.header)];
  const body = payload.rows.map((row, idx) =>
    payload.columns.map((col) => String(col.accessor(row, idx) ?? ''))
  );
  const foot =
    payload.totalsRow && payload.totalsRow.length === payload.columns.length
      ? [payload.totalsRow.map((v) => String(v ?? ''))]
      : undefined;

  autoTable(doc, {
    startY: 92,
    head,
    body,
    foot,
    theme: 'striped',
    styles: {
      fontSize: 7.2,
      cellPadding: 4,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [248, 250, 252],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [226, 232, 240],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 26, right: 26, bottom: 38 },
    didDrawPage: () => {
      const pageCount = doc.getNumberOfPages();
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${payload.companyName || 'ISP Enterprise OSS/BSS'} — Confidential Operations Report`,
        26,
        pageHeight - 16
      );
      doc.text(`Page ${currentPage} of ${pageCount}`, pageWidth - 26, pageHeight - 16, {
        align: 'right',
      });
    },
  });

  doc.save(`${payload.fileNamePrefix}_${formatDateStamp()}.pdf`);
}
