// path: src/review/ReviewScreen.tsx
import * as React from 'react';
import type { ReviewModel } from './reviewModel';

export interface ReviewScreenProps {
  model: ReviewModel;
  pageImageUrls: string[];
  onChange: (itemId: string, newValue: number | null) => void;
  onConfirmField: (itemId: string) => void;
  onConfirmAll: () => void;
  onReanalyze: () => void;
  formatPaise: (paise: number | null) => string;
}

export function ReviewScreen(props: ReviewScreenProps): React.ReactElement {
  const { model, pageImageUrls, onChange, onConfirmField, onConfirmAll, onReanalyze, formatPaise } = props;

  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="overflow-auto">
        {pageImageUrls.map((url, i) => (
          <img key={i} src={url} alt={`page ${i + 1}`} className="w-full mb-2 border" />
        ))}
      </div>
      <div>
        <div className="flex justify-between items-center mb-2">
          <div>
            <div className="text-lg font-semibold">
              Grand Total: {model.totalsView.grandTotalDigits}
            </div>
            <div className="text-sm text-gray-700">{model.totalsView.grandTotalWords}</div>
          </div>
          <div className="space-x-2">
            <button tabIndex={-1} onClick={onReanalyze} className="px-3 py-1 border rounded">Re-analyze</button>
            <button
              tabIndex={-1}
              disabled={!model.canConfirmAndPost}
              onClick={onConfirmAll}
              className={`px-3 py-1 rounded text-white ${model.canConfirmAndPost ? 'bg-green-600' : 'bg-gray-400'}`}
            >
              Confirm and post
            </button>
          </div>
        </div>
        <div className="text-sm mb-2">
          {model.blockCount > 0
            ? <span className="text-red-700">{model.blockCount} blocking issue(s)</span>
            : <span className="text-green-700">No blocking issues</span>}
        </div>
        <ul className="divide-y border rounded">
          {model.items.map(item => (
            <li key={item.id} className={`p-2 ${rowClass(item.priority)}`}>
              <div className="flex justify-between">
                <span className="font-medium">{item.label}</span>
                <span className="text-xs uppercase">{item.priority}</span>
              </div>
              <div className="text-sm">{item.issueText}</div>
              <div className="flex gap-2 mt-1">
                <input
                  className="border rounded px-2 py-1 text-sm"
                  defaultValue={item.currentValue}
                  onBlur={e => {
                    const v = e.target.value.replace(/[^\d.-]/g, '');
                    onChange(item.id, v === '' ? null : Math.round(Number(v) * 100));
                  }}
                />
                <button
                  tabIndex={-1}
                  className="px-2 py-1 text-sm border rounded"
                  onClick={() => onConfirmField(item.id)}
                >
                  {item.confirmed ? 'Confirmed' : 'Confirm'}
                </button>
              </div>
              {item.alternatives && item.alternatives.length > 0 && (
                <div className="text-xs mt-1">
                  Alternatives: {item.alternatives.map(a => `${a.value} (${Math.round(a.confidence * 100)}%)`).join(' / ')}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="text-xs text-gray-500 mt-2">
          Tip: Tab/Enter move only through data fields. Esc goes back. Toolbar buttons are not in the tab order.
        </div>
      </div>
    </div>
  );
}

function rowClass(p: ReviewModel['items'][number]['priority']): string {
  switch (p) {
    case 'block': return 'bg-red-50';
    case 'conflict': return 'bg-orange-50';
    case 'repaired': return 'bg-yellow-50';
    case 'low': return 'bg-blue-50';
    default: return '';
  }
}
