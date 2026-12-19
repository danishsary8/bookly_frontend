import { api } from "@/api/client";
import { getSession, getToken, setSession, STAFF_IDLE_MS } from "@/api/session";
import { toast } from "@/stores/toast";

const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

export function watchStaffActivity(workspace: boolean) {
  const initial = getSession("staff");
  if (!initial) return () => {};
  // Migrate once across tabs. The API still checks the original server-side deadline.
  if (initial.staffActivityAt === undefined) setSession("staff", initial);

  let warning: number | undefined;
  let pending = false;
  const check = () => {
    const session = getSession("staff");
    if (!session) {
      getToken("staff"); // Purge the expired record and notify SessionWatcher.
      return;
    }
    if (session.token !== initial.token || session.staffActivityAt === undefined) return;
    const remaining = session.staffActivityAt + STAFF_IDLE_MS - Date.now();
    if (remaining <= 120_000 && warning === undefined) {
      warning = toast.info({
        title: "Your staff session will sign out soon",
        description: "Save your work. Continue in the staff workspace to stay signed in.",
        duration: remaining,
      });
    } else if (remaining > 120_000 && warning !== undefined) {
      toast.dismiss(warning);
      warning = undefined;
    }
  };

  const activity = async () => {
    if (pending || document.hidden) return;
    const session = getSession("staff");
    const at = Date.now();
    if (!session) return check();
    if (session.token !== initial.token || at - (session.staffActivityAt ?? 0) < 30_000) return;
    pending = true;
    try {
      await api.post("/staff/auth/activity");
      const current = getSession("staff");
      if (current?.token === initial.token && (current.staffActivityAt ?? 0) < at) {
        setSession("staff", { ...current, staffActivityAt: at });
        check();
      }
    } catch {
      // The API client handles 401. Offline activity cannot prolong a session.
    } finally {
      pending = false;
    }
  };

  const timer = window.setInterval(check, 5_000);
  document.addEventListener("visibilitychange", check);
  if (workspace) for (const event of events) window.addEventListener(event, activity, { passive: true });
  return () => {
    window.clearInterval(timer);
    if (warning !== undefined) toast.dismiss(warning);
    document.removeEventListener("visibilitychange", check);
    for (const event of events) window.removeEventListener(event, activity);
  };
}
