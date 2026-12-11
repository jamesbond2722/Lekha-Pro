/**
 * Root window close bridge (`app:request-close`).
 * Mounted once at App root above AuthGate so clicking X on Login / Setup / Lock
 * screens closes cleanly without deadlocking, while an active workspace can
 * intercept and display ExitConfirmModal.
 */

type CloseHandler = () => void;

let workspaceCloseHandler: CloseHandler | null = null;

export function registerWorkspaceCloseHandler(handler: CloseHandler): () => void {
  workspaceCloseHandler = handler;
  return () => {
    if (workspaceCloseHandler === handler) {
      workspaceCloseHandler = null;
    }
  };
}

export function confirmImmediateAppClose(): void {
  const api = (
    window as { electronAPI?: { confirmClose?: () => void; close?: () => void } }
  ).electronAPI;
  if (api?.confirmClose) {
    api.confirmClose();
  } else if (api?.close) {
    api.close();
  } else {
    window.close();
  }
}

export function handleRootRequestClose(): void {
  if (workspaceCloseHandler) {
    workspaceCloseHandler();
    return;
  }
  confirmImmediateAppClose();
}
