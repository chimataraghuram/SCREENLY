import type { ConvertedOutput } from '../zip';

export interface SpreadsheetConvertOptions {
  outputFormat: 'xlsx' | 'xls' | 'csv' | 'tsv' | 'ods' | 'json' | 'html' | 'pdf';
  sheetIndex: number;
  csvDelimiter: ',' | ';' | '\t' | '|';
  includeHeaders: boolean;
  orientation: 'portrait' | 'landscape';
}

function stripExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export async function getSheetNames(file: File): Promise<string[]> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  return wb.SheetNames;
}

export async function convertSpreadsheetFile(
  file: File,
  options: SpreadsheetConvertOptions
): Promise<ConvertedOutput> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[options.sheetIndex] ?? wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('No worksheets found in this file.');
  }
  const sheet = wb.Sheets[sheetName];
  const baseName = stripExt(file.name);

  switch (options.outputFormat) {
    case 'xlsx':
    case 'xls':
    case 'ods': {
      const bookType = options.outputFormat;
      const outBuf = XLSX.write(wb, { bookType, type: 'array' }) as ArrayBuffer;
      const mimeMap = {
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        xls: 'application/vnd.ms-excel',
        ods: 'application/vnd.oasis.opendocument.spreadsheet',
      };
      return {
        filename: `${baseName}.${options.outputFormat}`,
        blob: new Blob([outBuf], { type: mimeMap[options.outputFormat] }),
        mime: mimeMap[options.outputFormat],
      };
    }
    case 'csv': {
      const csv = XLSX.utils.sheet_to_csv(sheet, { FS: options.csvDelimiter });
      const finalCsv = options.includeHeaders ? csv : csv.split('\n').slice(1).join('\n');
      return {
        filename: `${baseName}.csv`,
        blob: new Blob([finalCsv], { type: 'text/csv;charset=utf-8' }),
        mime: 'text/csv',
      };
    }
    case 'tsv': {
      const tsv = XLSX.utils.sheet_to_csv(sheet, { FS: '\t' });
      const finalTsv = options.includeHeaders ? tsv : tsv.split('\n').slice(1).join('\n');
      return {
        filename: `${baseName}.tsv`,
        blob: new Blob([finalTsv], { type: 'text/tab-separated-values;charset=utf-8' }),
        mime: 'text/tab-separated-values',
      };
    }
    case 'json': {
      const rows = XLSX.utils.sheet_to_json(sheet, {
        header: options.includeHeaders ? undefined : 1,
      });
      return {
        filename: `${baseName}.json`,
        blob: new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' }),
        mime: 'application/json',
      };
    }
    case 'html': {
      const html = XLSX.utils.sheet_to_html(sheet);
      return {
        filename: `${baseName}.html`,
        blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
        mime: 'text/html',
      };
    }
    case 'pdf': {
      const { jsPDF } = await import('jspdf');
      const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 });
      const displayRows = options.includeHeaders ? rows : rows.slice(1);
      const pdf = new jsPDF({
        orientation: options.orientation,
        unit: 'pt',
        format: 'a4',
      });
      const margin = 32;
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(8.5);
      let y = margin + 10;
      const maxChars = Math.floor((pageW - margin * 2) / 5.2);
      for (const row of displayRows) {
        if (y > pageH - margin) {
          pdf.addPage();
          y = margin + 10;
        }
        const line = row.map((cell) => String(cell ?? '')).join(' | ').slice(0, maxChars);
        pdf.text(line, margin, y);
        y += 12;
      }
      return {
        filename: `${baseName}.pdf`,
        blob: pdf.output('blob'),
        mime: 'application/pdf',
      };
    }
  }
}
