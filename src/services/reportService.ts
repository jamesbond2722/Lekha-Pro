/**
 * LekhaPro: Universal Report Framework Service
 * Rule: Strictly < 300 lines. Money in integer paise.
 */

import { ReportDef, ReportFilterParams, ReportResult } from '../types/reportTypes';
import { getDbBridge } from './dbBridge';

export async function fetchReportDefinitions(): Promise<ReportDef[]> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('report:getDefs');
      return res || [];
    } catch (err) {
      console.error('Failed to fetch report definitions:', err);
    }
  }
  return [];
}

export async function fetchReportDefinition(id: string): Promise<ReportDef | null> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('report:getDef', { id });
      return res || null;
    } catch (err) {
      console.error(`Failed to fetch report definition "${id}":`, err);
    }
  }
  return null;
}

export async function executeReportQuery(
  reportId: string,
  params: ReportFilterParams = {}
): Promise<ReportResult> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('report:execute', { reportId, params });
      if (res) return res;
    } catch (err) {
      console.error(`Failed to execute report "${reportId}":`, err);
      throw err;
    }
  }
  throw new Error('Database connection not available to execute report');
}

export async function fetchReportViews(reportId: string): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('reportView:get', { reportId }) || [];
    } catch (err) {
      console.error(`Failed to fetch report views for "${reportId}":`, err);
    }
  }
  return [];
}

export async function saveReportView(view: {
  id?: string;
  reportId: string;
  name: string;
  filtersJson?: string;
  columnsJson?: string;
  isDefault?: boolean;
}): Promise<any> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('reportView:save', view);
    } catch (err) {
      console.error('Failed to save report view:', err);
    }
  }
  return null;
}

export async function deleteReportView(viewId: string): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('reportView:delete', { viewId });
    } catch (err) {
      console.error(`Failed to delete report view "${viewId}":`, err);
    }
  }
  return false;
}

export async function fetchPrintTemplates(docType: string): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('printTemplate:get', { docType }) || [];
    } catch (err) {
      console.error(`Failed to fetch print templates for "${docType}":`, err);
    }
  }
  return [];
}

export async function savePrintTemplate(tpl: {
  id?: string;
  docType: string;
  name: string;
  jsonLayout: string;
  isDefault?: boolean;
}): Promise<any> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('printTemplate:save', tpl);
    } catch (err) {
      console.error('Failed to save print template:', err);
    }
  }
  return null;
}

export async function fetchReportSchedules(): Promise<any[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('reportSchedule:getAll') || [];
    } catch (err) {
      console.error('Failed to fetch report schedules:', err);
    }
  }
  return [];
}

export async function saveReportSchedule(schedule: {
  id?: string;
  reportId: string;
  paramsJson?: string;
  format: string;
  folder: string;
  cronRule?: string;
  isActive?: boolean;
}): Promise<any> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('reportSchedule:save', schedule);
    } catch (err) {
      console.error('Failed to save report schedule:', err);
    }
  }
  return null;
}

export async function deleteReportSchedule(id: string): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('reportSchedule:delete', { id });
    } catch (err) {
      console.error(`Failed to delete report schedule "${id}":`, err);
    }
  }
  return false;
}
