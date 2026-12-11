import type { ReportScaleFactor } from '../utils/formatters';
import type { ReportRangeCriteria } from './reportFilterUtils';
import { countActiveMultiFilters, type MultiFilterSpec } from './reportMultiFilter';

export function buildReportFilterSummary(opts: {
  format?: string;
  viewMode?: string;
  isDetailed?: boolean;
  scale?: ReportScaleFactor;
  criteria?: ReportRangeCriteria;
  multiFilter?: MultiFilterSpec;
  extra?: string[];
}): string {
  const parts: string[] = [];
  if (opts.format) parts.push(`Format: ${opts.format === 'tformat' ? 'T-Format' : 'ICAI'}`);
  if (opts.viewMode) parts.push(`View: ${opts.viewMode}`);
  if (typeof opts.isDetailed === 'boolean') parts.push(opts.isDetailed ? 'Detailed' : 'Summarized');
  if (opts.scale && opts.scale !== 'actual') parts.push(`Scale: ${opts.scale}`);
  if (opts.criteria?.query?.trim()) parts.push(`Search: "${opts.criteria.query.trim()}"`);
  if (opts.criteria?.hideZero) parts.push('Hide Zero: Yes');
  if (opts.criteria?.groupName && opts.criteria.groupName !== 'ALL') parts.push(`Group: ${opts.criteria.groupName}`);
  if (opts.criteria?.drCr && opts.criteria.drCr !== 'ALL') parts.push(`Side: ${opts.criteria.drCr}`);
  const mfCount = opts.multiFilter ? countActiveMultiFilters(opts.multiFilter) : 0;
  if (mfCount > 0) parts.push(`Multi-Filters: ${mfCount}`);
  if (opts.extra) parts.push(...opts.extra.filter(Boolean));
  return parts.join(' | ');
}
