import React, { useEffect, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, Info, Trash2, X, AlertTriangle } from 'lucide-react';
import {
  clearNotificationHistory,
  dismissToast,
  getActiveToasts,
  getNotificationHistory,
  getUnreadNotificationCount,
  hydrateNotificationHistory,
  markAllNotificationsRead,
  subscribeNotifications,
  type ToastTone,
} from '../../services/notificationStore';

const TONE_ICON: Record<ToastTone, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-success shrink-0" />,
  info: <Info className="w-4 h-4 text-accent shrink-0" />,
  warning: <AlertTriangle className="w-4 h-4 text-warning shrink-0" />,
  error: <AlertCircle className="w-4 h-4 text-danger shrink-0" />,
};

export const ToastContainer: React.FC = () => {
  const [, setTick] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    void hydrateNotificationHistory();
    return subscribeNotifications(() => setTick((t) => t + 1));
  }, []);

  const toasts = getActiveToasts();
  const history = getNotificationHistory();
  const unread = getUnreadNotificationCount();

  return (
    <>
      {/* Live Toast Stack (bottom-right above status bar) */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="print:hidden fixed bottom-10 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-full pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto rounded-lg border border-line bg-surface shadow-floating p-3 flex items-start gap-2.5 text-xs"
          >
            <div className="mt-0.5">{TONE_ICON[toast.tone]}</div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="font-semibold text-fg">{toast.title}</div>
              {toast.detail && <div className="text-fg-secondary break-words">{toast.detail}</div>}
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    void toast.action?.onAction();
                    dismissToast(toast.id);
                  }}
                  className="text-accent font-semibold hover:underline focus:outline-none"
                >
                  {toast.action.label}
                </button>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
              className="text-fg-muted hover:text-fg p-0.5 rounded focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Compact Notification History Bell Trigger & Drawer */}
      <div className="print:hidden fixed bottom-10 right-4 z-40">
        {historyOpen && (
          <div
            role="dialog"
            aria-label="Recent notifications"
            className="mb-2 w-80 max-h-80 flex flex-col rounded-lg border border-line bg-surface shadow-floating overflow-hidden text-xs"
          >
            <div className="px-3 py-2 border-b border-line bg-surface-subtle flex items-center justify-between">
              <span className="font-semibold text-fg">Notifications ({history.length})</span>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotificationHistory}
                    className="text-fg-muted hover:text-danger inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={() => setHistoryOpen(false)}
                  className="text-fg-muted hover:text-fg"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto divide-y divide-line">
              {history.length === 0 ? (
                <div className="p-4 text-center text-fg-muted">No recent notifications.</div>
              ) : (
                history.map((item) => (
                  <div key={item.id} className="p-2.5 flex items-start gap-2">
                    <div className="mt-0.5">{TONE_ICON[item.tone]}</div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-fg">{item.title}</div>
                      {item.detail && <div className="text-fg-secondary">{item.detail}</div>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {history.length > 0 && (
          <button
            type="button"
            aria-label="Toggle notification history"
            onClick={() => {
              const next = !historyOpen;
              setHistoryOpen(next);
              if (next) markAllNotificationsRead();
            }}
            className="h-7 px-2.5 rounded-full border border-line bg-surface text-fg-secondary hover:text-fg shadow-floating inline-flex items-center gap-1.5 text-xs"
          >
            <Bell className="w-3 h-3 text-accent" />
            <span>{unread > 0 ? `${unread} new` : 'History'}</span>
          </button>
        )}
      </div>
    </>
  );
};
