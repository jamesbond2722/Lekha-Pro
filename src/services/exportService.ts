import { formatPaise } from '../utils/formatters';
import { insertEditLogEntry } from './editLogService';

export interface ExportColumn {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'money' | 'qty' | 'date' | 'rate' | 'badge';
  total?: boolean;
}

export interface ExportOptions {
  reportId: string;
  title: string;
  columns: ExportColumn[];
  rows: Record<string, any>[];
  totals?: Record<string, number>;
  companyName?: string;
  periodLabel?: string;
}

export function logExportEvent(reportId: string, format: string): void {
  try {
    insertEditLogEntry({
      entity_type: 'REPORT',
      entity_id: reportId,
      action: 'EXPORT',
      reason: `Exported as ${format.toUpperCase()}`
    }).catch(err => console.warn('Export log skipped:', err));
  } catch (err) {
    // Non-blocking for export
  }
}

function triggerDownload(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// 1. CSV Export (UTF-8 with BOM)
export function exportToCsv(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'csv');
  const bom = '\uFEFF';
  const headers = opts.columns.map(c => `"${c.label.replace(/"/g, '""')}"`).join(',');
  
  const dataLines = opts.rows.map(row => {
    return opts.columns.map(col => {
      const val = row[col.key];
      if (val === undefined || val === null) return '""';
      if (col.type === 'money') {
        const num = typeof val === 'number' ? (val / 100).toFixed(2) : String(val);
        return `"${num}"`;
      }
      return `"${String(val).replace(/"/g, '""')}"`;
    }).join(',');
  });

  // Add totals row if present
  if (opts.totals && Object.keys(opts.totals).length > 0) {
    const totalLine = opts.columns.map(col => {
      if (col.total && opts.totals![col.key] !== undefined) {
        return `"${(opts.totals![col.key] / 100).toFixed(2)}"`;
      }
      return col.key === opts.columns[0]?.key ? '"TOTAL"' : '""';
    }).join(',');
    dataLines.push(totalLine);
  }

  const csvContent = bom + [headers, ...dataLines].join('\r\n');
  const safeName = (opts.title || 'Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(`${safeName}_${new Date().toISOString().slice(0, 10)}.csv`, csvContent, 'text/csv;charset=utf-8;');
}

// 2. Excel SpreadsheetML Export (Native XML compatible with Excel without external libs)
export function exportToXlsxXml(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'xlsx');
  const safeTitle = (opts.title || 'Report').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  
  const headerCells = opts.columns.map(c => `
    <Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${c.label.replace(/&/g, '&amp;')}</Data></Cell>
  `).join('');

  const rowXml = opts.rows.map(row => {
    const cells = opts.columns.map(col => {
      const val = row[col.key];
      if (val === undefined || val === null) {
        return `<Cell><Data ss:Type="String"></Data></Cell>`;
      }
      if (col.type === 'money' || col.type === 'number' || col.type === 'qty') {
        const num = col.type === 'money' ? (Number(val) / 100) : Number(val);
        return `<Cell ss:StyleID="${col.type === 'money' ? 'CurrencyStyle' : 'NumberStyle'}"><Data ss:Type="Number">${isNaN(num) ? 0 : num}</Data></Cell>`;
      }
      const text = String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `<Cell><Data ss:Type="String">${text}</Data></Cell>`;
    }).join('');
    return `<Row>${cells}</Row>`;
  }).join('');

  // Totals Row
  let totalRowXml = '';
  if (opts.totals && Object.keys(opts.totals).length > 0) {
    const cells = opts.columns.map(col => {
      if (col.total && opts.totals![col.key] !== undefined) {
        const tot = opts.totals![col.key] / 100;
        return `<Cell ss:StyleID="TotalCurrencyStyle"><Data ss:Type="Number">${tot}</Data></Cell>`;
      }
      const label = col.key === opts.columns[0]?.key ? 'TOTAL' : '';
      return `<Cell ss:StyleID="TotalLabelStyle"><Data ss:Type="String">${label}</Data></Cell>`;
    }).join('');
    totalRowXml = `<Row>${cells}</Row>`;
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Center"/></Style>
  <Style ss:ID="HeaderStyle"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1E3A5F" ss:Pattern="Solid"/></Style>
  <Style ss:ID="CurrencyStyle"><NumberFormat ss:Format="#,##0.00"/></Style>
  <Style ss:ID="NumberStyle"><NumberFormat ss:Format="#,##0"/></Style>
  <Style ss:ID="TotalLabelStyle"><Font ss:Bold="1"/><Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/></Style>
  <Style ss:ID="TotalCurrencyStyle"><Font ss:Bold="1"/><NumberFormat ss:Format="#,##0.00"/><Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/></Style>
 </Styles>
 <Worksheet ss:Name="${safeTitle.slice(0, 31)}">
  <Table>
   <Row>${headerCells}</Row>
   ${rowXml}
   ${totalRowXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const safeName = (opts.title || 'Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(`${safeName}_${new Date().toISOString().slice(0, 10)}.xml`, xml, 'application/vnd.ms-excel');
}

// 3. JSON Export
export function exportToJson(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'json');
  const exportPayload = {
    reportId: opts.reportId,
    title: opts.title,
    exportedAt: new Date().toISOString(),
    companyName: opts.companyName,
    period: opts.periodLabel,
    columns: opts.columns,
    totals: opts.totals,
    data: opts.rows
  };
  const json = JSON.stringify(exportPayload, null, 2);
  const safeName = (opts.title || 'Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(`${safeName}_${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
}

// 4. Print Trigger
export function printReport(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'print');
  window.print();
}
