import React, { useState } from 'react';
import { FolderOpen, Save } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { Button } from './Button';

export interface PathPickerConfirmResult {
  folderPath: string;
  fileName: string;
  openFolderAfterSave: boolean;
}

export interface PathPickerModalProps {
  isOpen: boolean;
  title?: string;
  defaultFolder: string;
  defaultFileName: string;
  extensionLabel?: string;
  onBrowseFolder?: () => Promise<string | null>;
  onConfirm: (result: PathPickerConfirmResult) => void;
  onCancel: () => void;
}

export const PathPickerModal: React.FC<PathPickerModalProps> = ({
  isOpen,
  title = 'Choose Save Location',
  defaultFolder,
  defaultFileName,
  extensionLabel,
  onBrowseFolder,
  onConfirm,
  onCancel,
}) => {
  const [folderPath, setFolderPath] = useState(defaultFolder);
  const [fileName, setFileName] = useState(defaultFileName);
  const [openFolderAfterSave, setOpenFolderAfterSave] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setFolderPath(defaultFolder);
      setFileName(defaultFileName);
    }
  }, [isOpen, defaultFolder, defaultFileName]);

  const handleBrowse = async () => {
    if (!onBrowseFolder) return;
    const picked = await onBrowseFolder();
    if (picked) setFolderPath(picked);
  };

  const handleSave = () => {
    const cleanName = fileName.trim() || defaultFileName;
    onConfirm({
      folderPath: folderPath.trim(),
      fileName: cleanName,
      openFolderAfterSave,
    });
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onCancel}
      onConfirm={handleSave}
      ariaLabel={title}
      maxWidthClass="max-w-lg"
      header={
        <div className="px-4 py-3 flex items-center gap-2">
          <Save className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-fg">{title}</h3>
        </div>
      }
      footer={
        <div className="px-4 py-2.5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" shortcut="Esc" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" shortcut="Enter" onClick={handleSave}>
            Save File
          </Button>
        </div>
      }
    >
      <div className="p-4 space-y-3 text-xs">
        <div className="space-y-1">
          <label className="font-semibold text-fg-secondary block">Save to Folder</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              placeholder="Documents\LekhaPro\Exports"
              className="lp-input text-xs py-1.5 flex-1 font-mono"
            />
            {onBrowseFolder && (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<FolderOpen className="w-3.5 h-3.5" />}
                onClick={() => void handleBrowse()}
              >
                Browse…
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <label className="font-semibold text-fg-secondary block">
            File Name {extensionLabel ? `(${extensionLabel})` : ''}
          </label>
          <input
            type="text"
            data-autofocus="true"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="lp-input text-xs py-1.5 font-mono"
          />
        </div>

        <label className="flex items-center gap-2 pt-1 text-fg-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            checked={openFolderAfterSave}
            onChange={(e) => setOpenFolderAfterSave(e.target.checked)}
            className="rounded border-line text-accent focus:ring-accent"
          />
          <span>Open folder after saving</span>
        </label>
      </div>
    </ModalShell>
  );
};
