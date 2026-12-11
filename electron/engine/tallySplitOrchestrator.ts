import * as fs from 'fs';
import * as path from 'path';
import { splitCompanyDatabase } from './splitCompanyEngine';

export function splitImportedCompanyByYears(
  sourcePath: string,
  fyStartDatesDescOrAsc: Array<{ label: string; startDate: string }>,
  outputDir?: string
): Array<{ fyLabel: string; filePath: string }> {
  const ordered = [...fyStartDatesDescOrAsc].sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (ordered.length <= 1) return [];

  const targetDir = outputDir || path.dirname(sourcePath);
  const stem = path.basename(sourcePath, path.extname(sourcePath)).replace(/\s*\(FY.*\)$/i, '');
  const results: Array<{ fyLabel: string; filePath: string }> = [];
  let workingSource = sourcePath;
  const tempFilesToClean: string[] = [];

  for (let i = 0; i < ordered.length - 1; i++) {
    const currFy = ordered[i];
    const nextFy = ordered[i + 1];
    const isLastSplit = i === ordered.length - 2;
    const archiveOut = path.join(targetDir, `${stem} (${currFy.label}).lekha`);
    const activeOut = isLastSplit
      ? path.join(targetDir, `${stem} (${nextFy.label}).lekha`)
      : path.join(targetDir, `${stem}_split_tmp_${i}.lekha`);

    const splitRes = splitCompanyDatabase({
      sourcePath: workingSource,
      splitDate: nextFy.startDate,
      archiveFilePath: archiveOut,
      activeFilePath: activeOut
    });

    results.push({ fyLabel: currFy.label, filePath: splitRes.archiveFilePath });
    if (isLastSplit) {
      results.push({ fyLabel: nextFy.label, filePath: splitRes.activeFilePath });
    } else {
      tempFilesToClean.push(splitRes.activeFilePath);
      workingSource = splitRes.activeFilePath;
    }
  }

  for (const tmp of tempFilesToClean) {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore cleanup error on temp split artifact
    }
  }
  return results;
}
