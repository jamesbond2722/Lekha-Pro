import { FullBackupData } from '../types';
import { exportBackupFile, importBackupFile, resetDatabaseToDemo } from '../services/storage';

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

  const handleResetDemo = async () => {
    const initial = await resetDatabaseToDemo();
    setData(initial);
  };

  return {
    handleBackup,
    handleRestore,
    handleResetDemo
  };
}
