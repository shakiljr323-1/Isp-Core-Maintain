import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  FileType2,
  Printer,
} from 'lucide-react';
import {
  copyTableToClipboard,
  exportToCsv,
  exportToDocx,
  exportToExcel,
  exportToPdf,
  type ExportColumnDef,
} from '../utils/enterpriseExport';

export type ExportScopeMode = 'selected' | 'filtered' | 'all';

interface EnterpriseExportBarProps<T> {
  fileNamePrefix: string;
  reportTitle: string;
  companyName: string;
  columns: ExportColumnDef<T>[];
  selectedRows: T[];
  filteredRows: T[];
  allRows: T[];
  buildSummary: (rows: T[]) => Array<{ label: string; value: string | number }>;
  buildTotalsRow?: (rows: T[]) => Array<string | number>;
  onNotify?: (msg: string) => void;
  layout?: 'default' | 'sheet';
  subtitle?: string;
}

export function EnterpriseExportBar<T>({
  fileNamePrefix,
  reportTitle,
  companyName,
  columns,
  selectedRows,
  filteredRows,
  allRows,
  buildSummary,
  buildTotalsRow,
  onNotify,
  layout = 'default',
  subtitle,
}: EnterpriseExportBarProps<T>) {
  const [scope, setScope] = useState<ExportScopeMode>('filtered');
  const [copied, setCopied] = useState(false);
  const [busyFormat, setBusyFormat] = useState<string | null>(null);

  const effectiveScope: ExportScopeMode =
    scope === 'selected' && selectedRows.length === 0 ? 'filtered' : scope;

  const targetRows =
    effectiveScope === 'selected'
      ? selectedRows
      : effectiveScope === 'all'
        ? allRows
        : filteredRows;

  const scopeLabel =
    effectiveScope === 'selected'
      ? `Selected Rows (${selectedRows.length})`
      : effectiveScope === 'all'
        ? `All Records (${allRows.length})`
        : `Filtered View (${filteredRows.length})`;

  const buildPayload = () => ({
    fileNamePrefix,
    reportTitle,
    companyName,
    scopeLabel,
    summaryItems: buildSummary(targetRows),
    columns,
    rows: targetRows,
    totalsRow: buildTotalsRow ? buildTotalsRow(targetRows) : undefined,
  });

  const handleAction = async (fmt: 'copy' | 'xlsx' | 'docx' | 'csv' | 'pdf') => {
    if (targetRows.length === 0) {
      onNotify?.('No rows available to export for the selected scope.');
      return;
    }
    setBusyFormat(fmt);
    try {
      const payload = buildPayload();
      if (fmt === 'copy') {
        const count = await copyTableToClipboard(payload);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
        onNotify?.(`Copied ${count} rows to clipboard (${scopeLabel}).`);
      } else if (fmt === 'xlsx') {
        exportToExcel(payload);
        onNotify?.(`Downloaded Excel spreadsheet (.xlsx) with ${targetRows.length} rows.`);
      } else if (fmt === 'docx') {
        await exportToDocx(payload);
        onNotify?.(`Downloaded Word report (.docx) with ${targetRows.length} rows.`);
      } else if (fmt === 'csv') {
        exportToCsv(payload);
        onNotify?.(`Downloaded UTF-8 CSV with ${targetRows.length} rows.`);
      } else if (fmt === 'pdf') {
        exportToPdf(payload);
        onNotify?.(`Generated branded landscape PDF report (${targetRows.length} rows).`);
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : `Failed to export ${fmt.toUpperCase()}`);
    } finally {
      setBusyFormat(null);
    }
  };

  if (layout === 'sheet') {
    return (
      <div className="flex flex-col items-center justify-center gap-2 pt-1 pb-1 text-center">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-emerald-400">
            {companyName}
          </h3>
          {subtitle && (
            <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => handleAction('copy')}
            disabled={busyFormat !== null}
            className="glass-sheet-export-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3 text-cyan-400" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('xlsx')}
            disabled={busyFormat !== null}
            className="glass-sheet-export-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3 w-3 text-emerald-400" />
            <span>{busyFormat === 'xlsx' ? 'Building...' : 'Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('csv')}
            disabled={busyFormat !== null}
            className="glass-sheet-export-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <FileText className="h-3 w-3 text-amber-400" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('pdf')}
            disabled={busyFormat !== null}
            className="glass-sheet-export-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Printer className="h-3 w-3 text-rose-400" />
            <span>{busyFormat === 'pdf' ? 'Rendering...' : 'PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('docx')}
            disabled={busyFormat !== null}
            className="glass-sheet-export-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <FileType2 className="h-3 w-3 text-sky-400" />
            <span>{busyFormat === 'docx' ? 'Building...' : 'Word'}</span>
          </button>

          {selectedRows.length > 0 && (
            <div className="neu-obsidian-well ml-1 inline-flex items-center rounded-md p-0.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => setScope('selected')}
                className={`rounded px-2 py-0.5 font-medium transition-colors ${
                  effectiveScope === 'selected' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Selected ({selectedRows.length})
              </button>
              <button
                type="button"
                onClick={() => setScope('filtered')}
                className={`rounded px-2 py-0.5 font-medium transition-colors ${
                  effectiveScope === 'filtered' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Filtered ({filteredRows.length})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`rounded px-2 py-0.5 font-medium transition-colors ${
                  effectiveScope === 'all' ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({allRows.length})
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-noc-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
      {/* Export Scope Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-slate-400">Export Scope:</span>
        <div className="neu-obsidian-well inline-flex items-center rounded-lg p-0.5 text-[11px]">
          <button
            type="button"
            disabled={selectedRows.length === 0}
            onClick={() => setScope('selected')}
            className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors disabled:opacity-35 ${
              effectiveScope === 'selected'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Selected ({selectedRows.length})
          </button>
          <button
            type="button"
            onClick={() => setScope('filtered')}
            className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
              effectiveScope === 'filtered'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Filtered ({filteredRows.length})
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
              effectiveScope === 'all'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All ({allRows.length})
          </button>
        </div>
      </div>

      {/* 5 Export Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleAction('copy')}
          disabled={busyFormat !== null}
          className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-cyan-300 disabled:opacity-50"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-cyan-400" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleAction('xlsx')}
          disabled={busyFormat !== null}
          className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-emerald-300 disabled:opacity-50"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
          <span>{busyFormat === 'xlsx' ? 'Building...' : 'Excel (.xlsx)'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleAction('docx')}
          disabled={busyFormat !== null}
          className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-sky-300 disabled:opacity-50"
        >
          <FileType2 className="h-3.5 w-3.5 text-sky-400" />
          <span>{busyFormat === 'docx' ? 'Building...' : 'Word (.docx)'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleAction('csv')}
          disabled={busyFormat !== null}
          className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-amber-300 disabled:opacity-50"
        >
          <FileText className="h-3.5 w-3.5 text-amber-400" />
          <span>CSV</span>
        </button>

        <button
          type="button"
          onClick={() => handleAction('pdf')}
          disabled={busyFormat !== null}
          className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-rose-300 disabled:opacity-50"
        >
          <Printer className="h-3.5 w-3.5 text-rose-400" />
          <span>{busyFormat === 'pdf' ? 'Rendering...' : 'PDF Report'}</span>
        </button>
      </div>
    </div>
  );
}
