import React, { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { ACCEPT_ATTR } from './scanFileTypes';

interface ScanDropZoneProps {
  onFiles: (files: File[]) => void;
}

const IMAGE_EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/bmp': 'bmp', 'image/gif': 'gif',
};

export const ScanDropZone: React.FC<ScanDropZoneProps> = ({ onFiles }) => {
  const pickerRef = useRef<HTMLInputElement>(null);
  const jsonRef = useRef<HTMLInputElement>(null);
  const pasteCount = useRef(0);
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;
  const [dragging, setDragging] = useState(false);

  // Ctrl+V: a screenshot or photo on the clipboard is added as a bill. Plain text pastes are left alone.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length === 0) return;
      e.preventDefault();
      onFilesRef.current(
        files.map((f) => {
          if (!f.type.startsWith('image/') || !/^image\.\w+$/i.test(f.name || 'image.png')) return f;
          pasteCount.current += 1;
          return new File([f], `pasted-image-${pasteCount.current}.${IMAGE_EXT[f.type] ?? 'png'}`, { type: f.type });
        }),
      );
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const handlePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // lets the same file be chosen again
    if (files.length > 0) onFiles(files);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div
        onClick={() => pickerRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const files = Array.from(e.dataTransfer.files);
          if (files.length > 0) onFiles(files);
        }}
        className={`border-2 border-dashed rounded-lg p-5 bg-surface cursor-pointer flex flex-col items-center gap-2 text-center ${
          dragging ? 'border-accent bg-surface-subtle' : 'border-line hover:border-accent'
        }`}
      >
        <Upload className="w-7 h-7 text-accent" />
        <span className="text-sm font-semibold">Drop bills here - PDF, photo (JPG/PNG), Excel, CSV or text</span>
        <span className="text-[11px] text-fg-muted">You can also press Ctrl+V to paste a screenshot or photo.</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            pickerRef.current?.click();
          }}
          className="px-3 py-1.5 rounded bg-accent text-accent-fg text-xs font-semibold focus-visible:ring-2 focus-visible:ring-accent"
        >
          Choose files
        </button>
        <span className="text-[11px] text-fg-muted">100% offline — files stay on this computer</span>
        <input
          ref={pickerRef}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          aria-label="Choose bill files"
          className="hidden"
          onChange={handlePicked}
        />
      </div>

      <details className="text-[11px] text-fg-muted">
        <summary className="cursor-pointer select-none">Advanced: import OCR JSON</summary>
        <div className="pt-1.5">
          <button
            type="button"
            onClick={() => jsonRef.current?.click()}
            className="px-2.5 py-1 rounded border border-line bg-surface-subtle hover:bg-app text-xs font-medium text-fg"
          >
            Choose OCR JSON file
          </button>
          <input
            ref={jsonRef}
            type="file"
            accept=".json"
            aria-label="Choose OCR JSON file"
            className="hidden"
            onChange={handlePicked}
          />
        </div>
      </details>
    </div>
  );
};
