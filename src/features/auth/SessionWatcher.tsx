import { clearCustomerCache } from "./customerCache";
import { clearStaffCache } from "@/features/admin/staffSession";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { SESSION_EXPIRED_EVENT } from "@/api/client";
import { watchStaffActivity } from "./staffActivity";
import { type SessionKind, useSession } from "@/api/session";
import { isWorkspacePath, portalBase, portalFromPathname, portalPath } from "@/features/admin/portal";
import { withNext } from "@/lib/forms";
import { toast } from "@/stores/toast";
import { getDict } from "@/i18n";

/*
 * Reacts when the API rejects a customer's or staff member's token (expired, revoked, signed out on
 * another device): the API client has already cleared the session; this drops the
 * customer's cached cart and account data and says what happened, with a Sign in
 * link back to the current page. Protected pages redirect on their own because
 * their guard re-renders once the session is gone.
 */
export function SessionWatcher() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const staffToken = useSession("staff")?.token;
  const workspace = isWorkspacePath(location.pathname);
  useEffect(() => {
    if (staffToken) return watchStaffActivity(workspace);
  }, [staffToken, workspace]);
  const here = useRef(location.pathname + location.search);
  useEffect(() => {
    here.current = location.pathname + location.search;
  }, [location.pathname, location.search]);

  useEffect(() => {
    let shownAt = 0;
    const onExpired = (event: Event) => {
      const kind = (event as CustomEvent<{ kind: SessionKind }>).detail?.kind;
      // Several requests can fail together; one message is enough.
      const repeat = Date.now() - shownAt < 5000;
      if (kind === "staff") {
        clearStaffCache(queryClient);
        if (repeat) return;
        shownAt = Date.now();
        const portal = portalFromPathname(here.current);
        const next = isWorkspacePath(here.current) ? here.current : portalBase(portal);
        toast.info({
          title: portal === "admin" ? "Your admin session ended" : "Your staff session ended",
          description: "Sign in again to continue. Inactive sessions end after 30 minutes.",
          action: { label: "Sign in", href: `${portalPath(portal, "login")}?next=${encodeURIComponent(next)}` },
          duration: 10_000,
        });
        return;
      }
      if (kind !== "customer") return;
      clearCustomerCache(queryClient);
      if (repeat) return;
      shownAt = Date.now();
      toast.info({
        title: getDict().signin.signedOut,
        description: getDict().signin.signedOutLead,
        action: { label: getDict().signin.signIn, href: withNext("/login", here.current) },
        duration: 10_000,
      });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [queryClient]);

  return null;
}
