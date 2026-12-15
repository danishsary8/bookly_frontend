import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { staffAuthApi, type StaffUser } from "@/api/endpoints/staff";
import { clearSession, setSession, useSession } from "@/api/session";

/** The signed-in staff member, or null. */
export const useStaff = () => useSession<StaffUser>("staff");

export const startStaffSession = (token: { token: string; expires_at: string | null }, staff: StaffUser) =>
  setSession<StaffUser>("staff", { token: token.token, expiresAt: token.expires_at, user: staff });

/** Removes all cached staff data (including staff support inbox and admin newsletter queries) without touching customer cache. */
export function clearStaffCache(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: ["staff"] });
  queryClient.removeQueries({ queryKey: ["support", "staff"] });
  queryClient.removeQueries({ queryKey: ["newsletter", "summary"] });
  queryClient.removeQueries({ queryKey: ["newsletter", "campaigns"] });
  queryClient.removeQueries({ queryKey: ["newsletter", "campaign"] });
  queryClient.removeQueries({ queryKey: ["admin-newsletter-book-search"] });
}

/** Ends the staff session on the API (best effort) and on this device, and drops cached staff data. */
export function useStaffSignOut() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await staffAuthApi.logout().catch(() => undefined);
    clearSession("staff");
    clearStaffCache(queryClient);
  }, [queryClient]);
}
