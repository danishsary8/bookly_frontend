import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import {
  type BeforeInstallPromptEvent,
  isStandalone,
  rememberDismissed,
  wasDismissedRecently,
} from "@/lib/installPrompt";

/** Seconds on the shop before the popup appears, so it never greets a first click. */
const DELAY_MS = 20_000;

/*
 * A small card, bottom of the screen, asking the customer whether to install
 * Bookly. Only on browsers that support installing (Chrome/Edge on Android and
 * desktop), never in admin, checkout or the installed app itself, and not again
 * for 14 days after "Not now".
 */
export function InstallPrompt() {
  const { dict } = useT();
  const { pathname } = useLocation();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isStandalone() || wasDismissedRecently()) return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const timer = window.setTimeout(() => setReady(true), DELAY_MS);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(timer);
    };
  }, []);

  const busyPage = /^\/(admin|checkout|staff)/.test(pathname);
  if (!deferred || !ready || busyPage) return null;

  const dismiss = () => {
    rememberDismissed();
    setDeferred(null);
  };
  const install = async () => {
    const event = deferred;
    setDeferred(null);
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "dismissed") rememberDismissed();
  };

  return (
    <div
      role="dialog"
      aria-labelledby="install-title"
      aria-describedby="install-body"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border border-border bg-card p-4 shadow-xl sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      <div className="flex items-start gap-3">
        <img src="/icons/icon-192.png" alt="" width={48} height={48} className="size-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <h2 id="install-title" className="text-base font-semibold text-foreground">{dict.install.title}</h2>
          <p id="install-body" className="mt-1 text-sm text-muted-foreground">{dict.install.body}</p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={dict.install.close}
          className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring outline-none"
        >
          <X className="size-[18px]" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={dismiss}>{dict.install.later}</Button>
        <Button onClick={() => void install()}>{dict.install.install}</Button>
      </div>
    </div>
  );
}
