import { FullBackupData } from '../types';
import { exportBackupFile, importBackupFile } from '../services/storage';

export function useBackupActions(
  data: FullBackupData | null,
  setData: (data: FullBackupData) => void
) {
  const handleBackup = () => {
    if (data) exportBackupFile(data);
  };

  const handleRestore = async (file: File) => {
    const restored = await importBackupFile(file);
    setData(restored);
  };

  return {
    handleBackup,
    handleRestore
  };
}
