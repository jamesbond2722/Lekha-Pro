import { pushToast } from '../services/notificationStore';

export type ExportFolderCategory =
  | 'reports'
  | 'gst_returns'
  | 'tds_returns'
  | 'banking'
  | 'backups'
  | 'migration'
  | 'general';

export interface SaveFileOptions {
  suggestedFileName: string;
  content: string;
  category?: ExportFolderCategory;
  mimeType?: string;
  title?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
}

export interface SaveFileOutcome {
  success: boolean;
  canceled?: boolean;
  filePath?: string;
  error?: string;
}

const FOLDER_PREF_PREFIX = 'export_last_folder:';

export function buildDefaultExportSubfolder(companyName?: string, fyLabel?: string): string {
  const safeCo = (companyName || 'Company').replace(/[<>:"/\|?*]+/g, '_').trim();
  const safeFy = (fyLabel || 'CurrentFY').replace(/[<>:"/\|?*]+/g, '_').trim();
  return `Exports/${safeCo}/${safeFy}`;
}

export function mapSaveErrorToPlainEnglish(rawError?: string): string {
  const msg = String(rawError || '');
  if (/EACCES|EPERM|read-only|permission/i.test(msg)) {
    return 'This folder is read-only or protected by Windows. Please choose another folder such as Documents.';
  }
  if (/ENAMETOOLONG|path too long/i.test(msg)) {
    return 'The folder path or file name is too long for Windows. Choose a shorter folder path.';
  }
  if (/ENOSPC|no space/i.test(msg)) {
    return 'Not enough disk space available to save this file.';
  }
  return msg || 'Could not save the file. Please check the destination folder and try again.';
}

export async function saveTextFileWithPicker(opts: SaveFileOptions): Promise<SaveFileOutcome> {
  const category = opts.category || 'general';
  const bridge = typeof window !== 'undefined' ? (window as any).lekhaDb : undefined;
  const electronApi = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;

  if (bridge?.saveFile) {
    let rememberedDir: string | undefined;
    try {
      const settings = await bridge.getAppSettings?.();
      rememberedDir = settings?.[`${FOLDER_PREF_PREFIX}${category}`] || undefined;
    } catch { /* non-fatal */ }

    const res = await bridge.saveFile({
      suggestedFileName: opts.suggestedFileName,
      defaultDir: rememberedDir,
      content: opts.content,
      title: opts.title || 'Choose Save Location',
      filters: opts.filters,
    });

    if (res?.canceled) return { success: false, canceled: true };
    if (!res?.success) {
      const friendly = mapSaveErrorToPlainEnglish(res?.error);
      pushToast({ tone: 'error', title: 'Export could not be saved', detail: friendly });
      return { success: false, error: friendly };
    }

    if (res.filePath) {
      const lastSlash = Math.max(res.filePath.lastIndexOf('\\'), res.filePath.lastIndexOf('/'));
      if (lastSlash > 0) {
        const folder = res.filePath.slice(0, lastSlash);
        void bridge.setAppSetting?.(`${FOLDER_PREF_PREFIX}${category}`, folder);
      }
      pushToast({
        tone: 'success',
        title: 'File saved',
        detail: res.filePath,
        action: electronApi?.showInFolder
          ? { label: 'Show in folder', onAction: () => electronApi.showInFolder(res.filePath) }
          : undefined,
      });
    }
    return { success: true, filePath: res.filePath };
  }

  const blob = new Blob([opts.content], { type: opts.mimeType || 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = opts.suggestedFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { success: true };
}

export async function saveBinaryFileWithPicker(opts: {
  suggestedFileName: string;
  bytes: Uint8Array;
  category?: ExportFolderCategory;
  mimeType?: string;
  title?: string;
  filters?: Array<{ name: string; extensions: string[] }>;
}): Promise<SaveFileOutcome> {
  const blob = new Blob([opts.bytes as unknown as BlobPart], {
    type: opts.mimeType || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = opts.suggestedFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  pushToast({ tone: 'success', title: 'Exported', detail: opts.suggestedFileName });
  return { success: true, filePath: opts.suggestedFileName };
}
