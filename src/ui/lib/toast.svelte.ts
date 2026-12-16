export type ToastKind = "info" | "error";
export type ToastItem = { id: number; text: string; kind: ToastKind };

let nextId = 1;
export const toasts = $state<ToastItem[]>([]);

export function toast(text: string, kind: ToastKind = "info", ms = 3500) {
  const id = nextId++;
  toasts.push({ id, text, kind });
  setTimeout(() => dismissToast(id), ms);
}

export function dismissToast(id: number) {
  const i = toasts.findIndex((t) => t.id === id);
  if (i >= 0) toasts.splice(i, 1);
}
