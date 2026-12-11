import React, { useRef } from 'react';
import { Upload } from 'lucide-react';
import { gstService } from '../../services/gstService';
import type { PortalImportSummary } from '../../../electron/engine/gst/einvoiceResultImporter';

interface EinvoiceResultImportButtonProps {
  disabled?: boolean;
  onBusyChange: (busy: boolean) => void;
  onImported: (fileName: string, summary: PortalImportSummary) => Promise<void>;
  onError: (msg: string) => void;
}

export const EinvoiceResultImportButton: React.FC<EinvoiceResultImportButtonProps> = ({
  disabled = false,
  onBusyChange,
  onImported,
  onError
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onBusyChange(true);
    try {
      const isXlsx = file.name.toLowerCase().endsWith('.xlsx');
      const content = isXlsx
        ? await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = String(reader.result || '');
              resolve(res.includes(',') ? res.split(',')[1] : res);
            };
            reader.onerror = () => reject(new Error('Could not read selected file.'));
            reader.readAsDataURL(file);
          })
        : await file.text();

      const sum = await gstService.importEinvoiceResult({ content, fileName: file.name, isBase64: isXlsx });
      await onImported(file.name, sum);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,.xlsx,.csv"
        aria-label="Upload e-Invoice Portal Result File"
        onChange={(e) => void handleChange(e)}
        className="hidden"
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="lp-btn-primary text-xs"
      >
        <Upload className="w-3.5 h-3.5" />
        <span>Import Portal Result</span>
      </button>
    </>
  );
};
