import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../types';
import { executeReport } from './reportExecutionEngine';
import { 
  getReportSchedulesQuery, 
  updateScheduleLastRunQuery, 
  ReportScheduleRecord 
} from '../../db/queries/reportFrameworkQueries';

export interface SchedulerExecutionResult {
  scheduleId: string;
  reportId: string;
  outputPath?: string;
  success: boolean;
  error?: string;
}

export function isScheduleDue(schedule: ReportScheduleRecord, now = new Date()): boolean {
  if (!schedule.is_active) return false;
  if (!schedule.last_run_at) return true;

  const lastRun = new Date(schedule.last_run_at).getTime();
  const diffMs = now.getTime() - lastRun;
  const diffHours = diffMs / (1000 * 60 * 60);

  const rule = (schedule.cron_rule || 'daily').toLowerCase();

  if (rule === 'hourly') {
    return diffHours >= 1;
  }
  if (rule === 'daily') {
    return diffHours >= 24;
  }
  if (rule === 'weekly') {
    return diffHours >= 24 * 7;
  }
  if (rule === 'monthly') {
    return diffHours >= 24 * 30;
  }

  // Default: check if last run was yesterday or earlier
  return diffHours >= 24;
}

export function generateReportFileContent(
  reportResult: any,
  format: string
): { content: string; ext: string } {
  const { def, rows, totals } = reportResult;

  if (format === 'json') {
    return {
      content: JSON.stringify(reportResult, null, 2),
      ext: '.json'
    };
  }

  if (format === 'csv') {
    const bom = '\uFEFF';
    const headers = def.columns.map((c: any) => `"${c.label.replace(/"/g, '""')}"`).join(',');
    const dataLines = rows.map((row: any) => {
      return def.columns.map((c: any) => {
        const val = row[c.key];
        if (val === undefined || val === null) return '""';
        if (c.type === 'money') {
          return `"${(Number(val) / 100).toFixed(2)}"`;
        }
        return `"${String(val).replace(/"/g, '""')}"`;
      }).join(',');
    });
    return {
      content: bom + [headers, ...dataLines].join('\r\n'),
      ext: '.csv'
    };
  }

  // Default: JSON
  return {
    content: JSON.stringify(reportResult, null, 2),
    ext: '.json'
  };
}

export function runDueReportSchedules(
  db: SqliteDatabase,
  targetFolderOverride?: string
): SchedulerExecutionResult[] {
  const schedules = getReportSchedulesQuery(db);
  const results: SchedulerExecutionResult[] = [];
  const now = new Date();

  for (const schedule of schedules) {
    if (!isScheduleDue(schedule, now)) {
      continue;
    }

    try {
      let params = {};
      if (schedule.params_json) {
        try {
          params = JSON.parse(schedule.params_json);
        } catch (e) {
          // ignore
        }
      }

      const reportResult = executeReport(db, schedule.report_id, params);
      const { content, ext } = generateReportFileContent(reportResult, schedule.format);

      const targetFolder = targetFolderOverride || schedule.folder;
      if (!fs.existsSync(targetFolder)) {
        fs.mkdirSync(targetFolder, { recursive: true });
      }

      const fileName = `${schedule.report_id}_${now.toISOString().slice(0, 10)}_${Date.now()}${ext}`;
      const fullPath = path.join(targetFolder, fileName);
      fs.writeFileSync(fullPath, content, 'utf8');

      updateScheduleLastRunQuery(db, schedule.id, now.toISOString());

      results.push({
        scheduleId: schedule.id,
        reportId: schedule.report_id,
        outputPath: fullPath,
        success: true
      });
    } catch (err: any) {
      results.push({
        scheduleId: schedule.id,
        reportId: schedule.report_id,
        success: false,
        error: err?.message || String(err)
      });
    }
  }

  return results;
}
