/*
 * Holds Chrome/Edge's `beforeinstallprompt` event so the shop can show its own
 * install popup (Android and desktop). Safari and Firefox never fire it, so on
 * those browsers nothing is shown.
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "bookly-install-dismissed-at";
/** After "Not now", wait this long before asking again. */
export const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

export function wasDismissedRecently(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && at > 0 && now - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

export function rememberDismissed(now = Date.now()): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(now));
  } catch {
    /* private mode: the popup may come back next visit, which is fine */
  }
}

export function isStandalone(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches ?? false;
}

/** Registers the service worker (production builds only). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* install is a nice-to-have; the shop works without it */
    });
  });
}
