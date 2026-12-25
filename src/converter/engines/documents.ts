import type { ConvertedOutput } from '../zip';

export interface DocumentConvertOptions {
  outputFormat: 'txt' | 'html' | 'md' | 'pdf';
  pageSize: 'a4' | 'letter';
  orientation: 'portrait' | 'landscape';
  marginPt: number;
}

function stripExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlToPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

function markdownToSimpleHtml(md: string): string {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  for (const line of lines) {
    if (line.startsWith('### ')) out.push(`<h3>${escapeHtml(line.slice(4))}</h3>`);
    else if (line.startsWith('## ')) out.push(`<h2>${escapeHtml(line.slice(3))}</h2>`);
    else if (line.startsWith('# ')) out.push(`<h1>${escapeHtml(line.slice(2))}</h1>`);
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      out.push(`<li>${escapeHtml(line.slice(2))}</li>`);
    } else if (line.trim() === '') {
      out.push('<br/>');
    } else {
      const formatted = escapeHtml(line)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/`(.+?)`/g, '<code>$1</code>');
      out.push(`<p>${formatted}</p>`);
    }
  }
  return out.join('\n');
}

function htmlToSimpleMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines: string[] = [];
  doc.body.childNodes.forEach((node) => {
    const tag = (node as Element).tagName?.toLowerCase();
    const txt = (node.textContent || '').trim();
    if (!txt) return;
    if (tag === 'h1') lines.push(`# ${txt}`);
    else if (tag === 'h2') lines.push(`## ${txt}`);
    else if (tag === 'h3') lines.push(`### ${txt}`);
    else if (tag === 'li') lines.push(`- ${txt}`);
    else lines.push(txt);
  });
  return lines.join('\n\n');
}

export async function convertDocumentFile(
  file: File,
  inputExt: string,
  options: DocumentConvertOptions
): Promise<ConvertedOutput> {
  const raw = await file.text();
  const baseName = stripExt(file.name);
  const ext = inputExt.toLowerCase();

  let plainText = raw;
  if (ext === 'html' || ext === 'htm') {
    plainText = htmlToPlainText(raw);
  }

  switch (options.outputFormat) {
    case 'txt': {
      const blob = new Blob([plainText], { type: 'text/plain;charset=utf-8' });
      return { filename: `${baseName}.txt`, blob, mime: 'text/plain' };
    }
    case 'md': {
      const md =
        ext === 'html' || ext === 'htm' ? htmlToSimpleMarkdown(raw) : raw;
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      return { filename: `${baseName}.md`, blob, mime: 'text/markdown' };
    }
    case 'html': {
      const body =
        ext === 'md' || ext === 'markdown'
          ? markdownToSimpleHtml(raw)
          : ext === 'html' || ext === 'htm'
            ? raw
            : `<pre style="white-space:pre-wrap;font-family:system-ui,sans-serif;">${escapeHtml(raw)}</pre>`;
      const doc = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>${escapeHtml(baseName)}</title><style>body{max-width:780px;margin:40px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#111827;}code{background:#f3f4f6;padding:2px 6px;border-radius:4px;}</style></head><body>${body}</body></html>`;
      const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
      return { filename: `${baseName}.html`, blob, mime: 'text/html' };
    }
    case 'pdf': {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({
        orientation: options.orientation,
        unit: 'pt',
        format: options.pageSize,
      });
      const margin = Math.max(18, Math.min(96, options.marginPt));
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const maxW = pageW - margin * 2;
      const lineH = 15;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      const lines = pdf.splitTextToSize(plainText || ' ', maxW) as string[];
      let y = margin + 12;
      for (const line of lines) {
        if (y > pageH - margin) {
          pdf.addPage();
          y = margin + 12;
        }
        pdf.text(line, margin, y);
        y += lineH;
      }
      const blob = pdf.output('blob');
      return { filename: `${baseName}.pdf`, blob, mime: 'application/pdf' };
    }
  }
}
