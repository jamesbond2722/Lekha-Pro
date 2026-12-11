type DialogRequest =
  | { id: number; kind: 'alert'; message: string; title?: string; resolve: () => void }
  | { id: number; kind: 'confirm'; message: string; title?: string; resolve: (ok: boolean) => void };

type Listener = (req: DialogRequest | null) => void;

let nextId = 1;
const listeners = new Set<Listener>();
let activeReq: DialogRequest | null = null;

function notify() {
  for (const l of listeners) l(activeReq);
}

export function subscribeAppDialog(fn: Listener): () => void {
  listeners.add(fn);
  fn(activeReq);
  return () => listeners.delete(fn);
}

export function appAlert(message: string, title = 'Notice'): Promise<void> {
  return new Promise((resolve) => {
    activeReq = { id: nextId++, kind: 'alert', message, title, resolve };
    notify();
  });
}

export function appConfirm(message: string, title = 'Please Confirm'): Promise<boolean> {
  return new Promise((resolve) => {
    activeReq = { id: nextId++, kind: 'confirm', message, title, resolve };
    notify();
  });
}

export function resolveActiveAppDialog(accepted: boolean): void {
  const cur = activeReq;
  if (!cur) return;
  activeReq = null;
  notify();
  if (cur.kind === 'alert') cur.resolve();
  else cur.resolve(accepted);
}
