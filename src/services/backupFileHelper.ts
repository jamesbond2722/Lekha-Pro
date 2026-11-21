import { FullBackupData } from '../types';

export function exportBackupFile(data: FullBackupData): void {
  const activeCompany = data.companies[0]?.name || 'Company';
  const safeName = activeCompany.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `LekhaPro_Backup_${safeName}_${dateStr}.json`;

  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importBackupFile(file: File): Promise<FullBackupData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text) as FullBackupData;
        resolve(parsed);
      } catch (err: any) {
        reject(new Error(err.message || 'Failed to parse backup JSON file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file from disk'));
    reader.readAsText(file);
  });
}
