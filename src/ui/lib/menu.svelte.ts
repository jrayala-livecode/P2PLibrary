import type { IconName } from "./icons";

export type MenuItem = {
  label: string;
  icon?: IconName;
  run: () => void;
  testid?: string;
};

export type OpenMenu = { items: MenuItem[]; x: number; y: number; anchor: HTMLElement | null };

export const menu = $state<{ open: OpenMenu | null }>({ open: null });

/** Opens the app's single context menu under a button, or at a pointer position. */
export function openMenu(at: HTMLElement | { x: number; y: number }, items: MenuItem[]) {
  if (items.length === 0) return;
  if (at instanceof HTMLElement) {
    const box = at.getBoundingClientRect();
    menu.open = { items, x: box.right, y: box.bottom, anchor: at };
  } else {
    menu.open = { items, x: at.x, y: at.y, anchor: document.activeElement as HTMLElement | null };
  }
}

export function closeMenu(restoreFocus = true) {
  const anchor = menu.open?.anchor;
  menu.open = null;
  if (restoreFocus) anchor?.focus();
}
