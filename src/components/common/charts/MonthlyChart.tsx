import React, { useMemo, useRef, useState } from 'react';
import { formatPaise } from '../../../utils/formatters';
import { downloadSvgAsPng } from './chartExportHelper';
import {
  MonthlyChartToolbar,
  type ChartMode,
  type SeriesFilter
} from './MonthlyChartToolbar';

export interface MonthlyChartDatum {
  monthKey: string;
  monthLabel: string;
  debitPaise: number;
  creditPaise: number;
  closingPaise?: number;
  priorYearPaise?: number;
}

export interface MonthlyChartProps {
  title?: string;
  data: MonthlyChartDatum[];
  selectedMonthKey?: string | null;
  onSelectMonth?: (month: MonthlyChartDatum) => void;
  debitLabel?: string;
  creditLabel?: string;
  showClosingLine?: boolean;
  height?: number;
  fileNamePrefix?: string;
}

export const MonthlyChart: React.FC<MonthlyChartProps> = ({
  title = 'Monthly Trend',
  data,
  selectedMonthKey,
  onSelectMonth,
  debitLabel = 'Debit (Dr)',
  creditLabel = 'Credit (Cr)',
  showClosingLine = true,
  height = 220,
  fileNamePrefix = 'Monthly_Trend'
}) => {
  const [mode, setMode] = useState<ChartMode>('bar');
  const [series, setSeries] = useState<SeriesFilter>('both');
  const [showPriorYear, setShowPriorYear] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const hasPriorYear = useMemo(() => data.some((d) => typeof d.priorYearPaise === 'number'), [data]);
  const hasClosing = useMemo(
    () => showClosingLine && data.some((d) => typeof d.closingPaise === 'number'),
    [data, showClosingLine]
  );

  const maxVal = useMemo(() => {
    let m = 100;
    for (const d of data) {
      const dr = Math.abs(d.debitPaise || 0);
      const cr = Math.abs(d.creditPaise || 0);
      const net = Math.abs((d.debitPaise || 0) - (d.creditPaise || 0));
      const cl = hasClosing ? Math.abs(d.closingPaise || 0) : 0;
      const py = showPriorYear ? Math.abs(d.priorYearPaise || 0) : 0;
      if (series === 'both') m = Math.max(m, dr, cr, cl, py);
      else if (series === 'dr') m = Math.max(m, dr, py);
      else if (series === 'cr') m = Math.max(m, cr, py);
      else m = Math.max(m, net, py);
    }
    return m;
  }, [data, series, hasClosing, showPriorYear]);

  if (data.length === 0) {
    return (
      <div className="lp-card p-4 text-sm text-fg-muted text-center">
        No monthly figures available for this period.
      </div>
    );
  }

  const width = Math.max(600, data.length * 56);
  const padL = 16;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const slotW = plotW / data.length;
  const yOf = (paise: number) => padT + plotH - (Math.abs(paise) / maxVal) * plotH;
  const xCenter = (idx: number) => padL + idx * slotW + slotW / 2;
  const buildPolyline = (getter: (d: MonthlyChartDatum) => number) =>
    data.map((d, i) => `${xCenter(i).toFixed(1)},${yOf(getter(d)).toFixed(1)}`).join(' ');
  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="lp-card p-3 space-y-2">
      <MonthlyChartToolbar
        title={title}
        debitLabel={debitLabel}
        creditLabel={creditLabel}
        mode={mode}
        series={series}
        hasClosing={hasClosing}
        hasPriorYear={hasPriorYear}
        showPriorYear={showPriorYear}
        onChangeMode={setMode}
        onChangeSeries={setSeries}
        onTogglePriorYear={() => setShowPriorYear((v) => !v)}
        onSavePng={() => void downloadSvgAsPng(svgRef.current, `${fileNamePrefix}.png`)}
      />

      <div className="relative overflow-x-auto">
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none" role="img" aria-label={title}>
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padT + plotH * (1 - frac);
            return (
              <line key={frac} x1={padL} x2={width - padR} y1={y} y2={y} stroke="var(--line)" strokeDasharray="3 3" strokeWidth="1" />
            );
          })}
          <line x1={padL} x2={width - padR} y1={padT + plotH} y2={padT + plotH} stroke="var(--line-strong)" strokeWidth="1" />

          {data.map((d, idx) => {
            const cx = xCenter(idx);
            const isSelected = selectedMonthKey === d.monthKey;
            const barW = Math.min(18, Math.max(8, slotW * 0.28));
            const drY = yOf(d.debitPaise);
            const crY = yOf(d.creditPaise);
            const netY = yOf(Math.abs((d.debitPaise || 0) - (d.creditPaise || 0)));

            return (
              <g
                key={d.monthKey}
                data-testid={`month-slot-${d.monthKey}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectMonth?.(d)}
              >
                <rect
                  x={padL + idx * slotW + 2}
                  y={padT}
                  width={Math.max(4, slotW - 4)}
                  height={plotH}
                  rx="4"
                  fill={isSelected ? 'var(--selection)' : hoveredIdx === idx ? 'var(--row-hover)' : 'transparent'}
                />
                {mode === 'bar' && series === 'both' && (
                  <>
                    <rect x={cx - barW - 1} y={drY} width={barW} height={Math.max(0, padT + plotH - drY)} rx="2" fill="var(--debit)" />
                    <rect x={cx + 1} y={crY} width={barW} height={Math.max(0, padT + plotH - crY)} rx="2" fill="var(--credit)" />
                  </>
                )}
                {mode === 'bar' && series === 'dr' && (
                  <rect x={cx - barW / 2} y={drY} width={barW} height={Math.max(0, padT + plotH - drY)} rx="2" fill="var(--debit)" />
                )}
                {mode === 'bar' && series === 'cr' && (
                  <rect x={cx - barW / 2} y={crY} width={barW} height={Math.max(0, padT + plotH - crY)} rx="2" fill="var(--credit)" />
                )}
                {mode === 'bar' && series === 'net' && (
                  <rect x={cx - barW / 2} y={netY} width={barW} height={Math.max(0, padT + plotH - netY)} rx="2" fill="var(--chart-3)" />
                )}
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize={data.length >= 8 ? '10' : '11'}
                  fill={isSelected ? 'var(--accent)' : 'var(--fg-muted)'}
                  fontWeight={isSelected ? '700' : '500'}
                >
                  {data.length >= 8 ? d.monthLabel.replace(/\s+20(\d{2})$/, " '$1") : d.monthLabel}
                </text>
              </g>
            );
          })}

          {mode === 'line' && (series === 'both' || series === 'dr') && (
            <polyline fill="none" stroke="var(--debit)" strokeWidth="2.5" points={buildPolyline((d) => d.debitPaise)} />
          )}
          {mode === 'line' && (series === 'both' || series === 'cr') && (
            <polyline fill="none" stroke="var(--credit)" strokeWidth="2.5" points={buildPolyline((d) => d.creditPaise)} />
          )}
          {mode === 'line' && series === 'net' && (
            <polyline fill="none" stroke="var(--chart-3)" strokeWidth="2.5" points={buildPolyline((d) => Math.abs((d.debitPaise || 0) - (d.creditPaise || 0)))} />
          )}
          {hasClosing && series === 'both' && (
            <polyline fill="none" stroke="var(--chart-3)" strokeWidth="2" strokeDasharray="4 3" points={buildPolyline((d) => d.closingPaise || 0)} />
          )}
          {showPriorYear && hasPriorYear && (
            <polyline fill="none" stroke="var(--chart-6)" strokeWidth="1.75" strokeDasharray="5 4" points={buildPolyline((d) => d.priorYearPaise || 0)} />
          )}
        </svg>

        {hovered && (
          <div className="mt-1 px-2.5 py-1.5 rounded bg-surface-alt border border-line text-xs flex flex-wrap items-center gap-4 tabular-nums">
            <span className="font-semibold text-fg">{hovered.monthLabel}</span>
            <span className="text-debit font-medium">Dr: {formatPaise(hovered.debitPaise)}</span>
            <span className="text-credit font-medium">Cr: {formatPaise(hovered.creditPaise)}</span>
            {typeof hovered.closingPaise === 'number' && (
              <span className="text-fg-secondary">
                Closing: {formatPaise(Math.abs(hovered.closingPaise))} {hovered.closingPaise >= 0 ? 'Dr' : 'Cr'}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
