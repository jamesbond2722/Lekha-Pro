import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { loadPdfJs } from './pdfjsLoader';
import type { ScanFileKind } from './scanFileTypes';
import type { BBox } from '../../../scan-engine/src/core/types';

interface ScanSourcePreviewProps {
  file: File | null;
  kind: ScanFileKind | null;
  highlightBox?: BBox | null;
  pageWidth?: number;
  pageHeight?: number;
}

export const ScanSourcePreview: React.FC<ScanSourcePreviewProps> = ({
  file, kind, highlightBox, pageWidth = 1000, pageHeight = 1400,
}) => {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setPageNum(1);
    setNumPages(1);
    setPdfError(null);
    if (!file || kind !== 'image') {
      setImgUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, kind]);

  useEffect(() => {
    if (highlightBox && typeof highlightBox.page === 'number') {
      setPageNum(highlightBox.page + 1);
    }
  }, [highlightBox]);

  useEffect(() => {
    if (!file || kind !== 'pdf') return;
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjs.getDocument({ data: bytes }).promise;
        if (cancelled) {
          await doc.destroy();
          return;
        }
        setNumPages(doc.numPages);
        const safePage = Math.min(Math.max(1, pageNum), doc.numPages);
        const page = await doc.getPage(safePage);
        const vp = page.getViewport({ scale: 1.35 });
        const canvas = canvasRef.current;
        if (canvas && !cancelled) {
          canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport: vp }).promise;
          }
        }
        await doc.destroy();
      } catch (e: any) {
        if (!cancelled) setPdfError(e?.message || 'Could not preview PDF.');
      }
    })();
    return () => { cancelled = true; };
  }, [file, kind, pageNum]);

  if (!file) {
    return (
      <div className="border border-line rounded-lg bg-app p-6 flex flex-col items-center justify-center text-xs text-fg-muted min-h-[260px]">
        <FileText className="w-7 h-7 mb-2 opacity-60" />
        <span>Original bill preview appears here when you add an image or PDF.</span>
      </div>
    );
  }

  const boxStyle = highlightBox && pageWidth > 0 && pageHeight > 0
    ? {
        left: `${Math.max(0, Math.min(95, (highlightBox.x / pageWidth) * 100))}%`,
        top: `${Math.max(0, Math.min(95, (highlightBox.y / pageHeight) * 100))}%`,
        width: `${Math.max(4, Math.min(100, (highlightBox.w / pageWidth) * 100))}%`,
        height: `${Math.max(2, Math.min(100, (highlightBox.h / pageHeight) * 100))}%`,
      }
    : null;

  return (
    <div className="border border-line rounded-lg bg-app p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-fg-muted px-1">
        <span className="truncate font-medium text-fg">{file.name}</span>
        {kind === 'pdf' && numPages > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={pageNum <= 1}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="p-1 rounded border border-line bg-surface disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span>Page {pageNum} of {numPages}</span>
            <button
              type="button"
              disabled={pageNum >= numPages}
              onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
              aria-label="Next page"
              className="p-1 rounded border border-line bg-surface disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="max-h-[420px] overflow-auto flex items-start justify-center bg-surface rounded border border-line p-2">
        {kind === 'image' && imgUrl && (
          <div className="relative inline-block">
            <img src={imgUrl} alt={`Original bill ${file.name}`} className="max-w-full h-auto object-contain block" />
            {boxStyle && (
              <div
                aria-label="Highlighted source region"
                style={boxStyle}
                className="absolute border-2 border-accent bg-accent/15 pointer-events-none rounded-sm"
              />
            )}
          </div>
        )}
        {kind === 'pdf' && !pdfError && (
          <canvas ref={canvasRef} className="max-w-full h-auto" />
        )}
        {kind === 'pdf' && pdfError && (
          <span className="text-xs text-danger p-4">{pdfError}</span>
        )}
        {kind !== 'image' && kind !== 'pdf' && (
          <span className="text-xs text-fg-muted p-6">Imported from {kind?.toUpperCase() || 'text'} file.</span>
        )}
      </div>
    </div>
  );
};
