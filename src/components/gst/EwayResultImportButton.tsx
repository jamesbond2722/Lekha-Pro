import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { ewayCenterService } from '../../services/ewayCenterService';
import type { EwayImportSummary } from '../../../electron/engine/gst/ewayResultImporter';

interface EwayResultImportButtonProps {
  onImported: (summary: EwayImportSummary) => void;
  onError: (msg: string) => void;
}

export const EwayResultImportButton: React.FC<EwayResultImportButtonProps> = ({ onImported, onError }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const isXlsx = file.name.toLowerCase().endsWith('.xlsx');
      const content = isXlsx
        ? await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || '');
              resolve(res.includes(',') ? res.split(',')[1] : res);
            };
            reader.onerror = () => reject(new Error('Could not read Excel file.'));
            reader.readAsDataURL(file);
          })
        : await file.text();

      const summary = await ewayCenterService.importPortalResult({
        content,
        fileName: file.name,
        isBase64: isXlsx
      });
      onImported(summary);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,.csv,.xlsx"
        className="hidden"
        onChange={(e) => void handleFile(e)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app disabled:opacity-40"
      >
        <Upload className="w-3.5 h-3.5 text-accent" />
        <span>{busy ? 'Importing…' : 'Import Portal Result'}</span>
      </button>
    </>
  );
};
