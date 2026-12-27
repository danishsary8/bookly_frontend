import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronRight, Megaphone, Package } from "lucide-react";
import { Popover, Tabs } from "radix-ui";
import { Link } from "react-router-dom";
import { ordersApi, type OrderUpdate } from "@/api/endpoints/orders";
import { promotionsApi, promotionText } from "@/api/endpoints/promotions";
import { useSession } from "@/api/session";
import type { Customer } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { isVerified } from "@/features/auth/verification";
import { orderDateTime } from "@/features/orders/format";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n";
import { NotificationAnnouncement } from "./NotificationAnnouncement";

const announcementKey = ["storefront-announcements"] as const;
const tabClass = "min-h-11 min-w-0 flex-1 break-words border-b-2 border-transparent px-2 py-2 text-sm font-semibold text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:text-primary";
const rowClass = "flex min-h-14 min-w-0 items-center gap-3 rounded-lg p-2 text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function readAnnouncements(): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("bookly.announcements.read") ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is number => typeof id === "number") : [];
  } catch {
    return [];
  }
}

export function NotificationCenter() {
  const { dict, lang, locale } = useT();
  const t = dict.storefrontNotifications;
  const customer = useSession<Customer>("customer")?.user;
  const verified = Boolean(customer && isVerified(customer));
  const desktop = useMediaQuery("(min-width: 48rem)");
  const client = useQueryClient();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [announcementId, setAnnouncementId] = useState<number | null>(null);
  const announcementRow = useRef<HTMLButtonElement | null>(null);
  const [seen, setSeen] = useState(readAnnouncements);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const ordersKey = ["storefront-order-notifications", customer?.id] as const;
  const orders = useQuery({
    queryKey: ordersKey,
    queryFn: ({ signal }) => ordersApi.notifications(signal),
    enabled: verified && (ready || open),
    staleTime: 30_000,
    retry: false,
  });
  const announcements = useQuery({
    queryKey: announcementKey,
    queryFn: ({ signal }) => promotionsApi.announcements(signal),
    enabled: ready || open,
    staleTime: 30_000,
    retry: false,
  });
  const { mutate: markOrderRead } = useMutation({
    mutationFn: (id: number) => ordersApi.markNotificationRead(id),
    onSuccess: (_, id) => {
      client.setQueryData<OrderUpdate[]>(ordersKey, (items) => items?.map((item) => item.id === id ? { ...item, read: true } : item));
    },
  });

  useEffect(() => {
    const expires = (announcements.data ?? [])
      .map((item) => item.ends_at ? Date.parse(item.ends_at) : Infinity)
      .filter((end) => end > now);
    const next = Math.min(...expires);
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(0, next - Date.now())));
    return () => window.clearTimeout(timer);
  }, [announcements.data, now]);

  const liveAnnouncements = (announcements.data ?? []).filter((item) => !item.ends_at || Date.parse(item.ends_at) > now);
  const selectedAnnouncement = liveAnnouncements.find((item) => item.id === announcementId);
  const unreadOrders = verified && orders.data?.some((item) => !item.read);
  const unreadAnnouncements = liveAnnouncements.some((item) => !seen.includes(item.id));
  const unread = unreadOrders || unreadAnnouncements;

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setAnnouncementId(null);
    if (next && ready) {
      void client.invalidateQueries({ queryKey: announcementKey, exact: true });
      if (verified) void client.invalidateQueries({ queryKey: ordersKey, exact: true });
    }
  }

  function markAnnouncementRead(id: number) {
    if (seen.includes(id)) return;
    const next = [...new Set([...readAnnouncements(), ...seen, id])].slice(-100);
    setSeen(next);
    try {
      localStorage.setItem("bookly.announcements.read", JSON.stringify(next));
    } catch {
      // The current tab still remembers the read state when storage is unavailable.
    }
  }

  function backToAnnouncements() {
    setAnnouncementId(null);
    const row = announcementRow.current;
    if (row) {
      const id = row.id;
      requestAnimationFrame(() => document.getElementById(id)?.focus());
    }
  }

  const trigger = (
    <Button ref={triggerRef} variant="ghost" size="icon" className="relative" data-notification-center="" aria-label={unread ? t.unread : t.title}>
      <Bell aria-hidden="true" />
      {unread ? <span className="absolute right-2 top-2 size-2 rounded-full bg-destructive ring-2 ring-card" aria-hidden="true" /> : null}
    </Button>
  );
  const content = (
    <Tabs.Root defaultValue={verified ? "orders" : "announcements"} onValueChange={() => setAnnouncementId(null)}>
      <Tabs.List aria-label={t.title} className="flex border-b border-border px-3">
        <Tabs.Trigger value="orders" className={tabClass}>{t.orders}{unreadOrders ? <Unread label={t.unreadItem} inline /> : null}</Tabs.Trigger>
        <Tabs.Trigger value="announcements" className={tabClass}>{t.announcements}{unreadAnnouncements ? <Unread label={t.unreadItem} inline /> : null}</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="orders" className="p-3">
        {!verified ? (
          <p className="p-3 text-sm text-muted-foreground">
            {customer ? t.verify : t.signIn}{" "}
            <Link to="/account/orders" className="font-semibold text-primary underline" onClick={() => changeOpen(false)}>{customer ? t.verifyAction : dict.nav.signIn}</Link>
          </p>
        ) : orders.isPending ? <Status>{t.loading}</Status>
          : orders.isError ? <Retry text={t.error} label={t.retry} onClick={() => void orders.refetch()} />
          : !orders.data.length ? <Status>{t.noOrders}</Status>
          : (
            <ul className="divide-y divide-border">
              {orders.data.map((item) => (
                <li key={item.id} className="py-1">
                  <Link to={`/account/orders/${item.order_id}#order-tracking`} className={rowClass} onClick={() => {
                    if (!item.read) markOrderRead(item.id);
                    changeOpen(false);
                  }}>
                    <Package aria-hidden="true" className="size-5 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1 break-words">
                      <span className="block text-sm font-semibold">{item.status === "pending" ? dict.orderParts.stepPlaced : item.status === "paid" ? t.paymentConfirmed : dict.orderStatus[item.status]}</span>
                      <span className="block text-xs text-muted-foreground">{item.order_number} · {orderDateTime(item.created_at, locale)}</span>
                      {item.status === "shipped" ? <span className="block text-xs font-medium text-primary">{t.trackOrder}</span> : null}
                    </div>
                    {!item.read ? <Unread label={t.unreadItem} /> : null}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        {verified ? (
          <div className="mt-2 border-t border-border pt-2">
            <Button asChild variant="ghost" className="w-full text-primary">
              <Link to="/account/orders" onClick={() => changeOpen(false)}>{t.viewOrders}<ChevronRight aria-hidden="true" /></Link>
            </Button>
          </div>
        ) : null}
      </Tabs.Content>
      <Tabs.Content value="announcements" className="p-3">
        {selectedAnnouncement ? (
          <NotificationAnnouncement key={selectedAnnouncement.id} promotion={selectedAnnouncement} onBack={backToAnnouncements} onShop={() => changeOpen(false)} />
        ) : announcements.isPending ? <Status>{t.loading}</Status>
          : announcements.isError ? <Retry text={t.error} label={t.retry} onClick={() => void announcements.refetch()} />
          : !liveAnnouncements.length ? <Status>{t.noAnnouncements}</Status>
          : (
            <ul className="divide-y divide-border">
              {liveAnnouncements.map((item) => {
                const text = promotionText(item, lang);
                return (
                  <li key={item.id} className="py-1">
                    <button type="button" id={`notification-announcement-${item.id}`} className={`${rowClass} w-full text-start`} onClick={(event) => {
                      announcementRow.current = event.currentTarget;
                      markAnnouncementRead(item.id);
                      setAnnouncementId(item.id);
                    }}>
                      <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-primary">
                        <Megaphone aria-hidden="true" className="size-5" />
                        {item.image_url ? <img src={item.image_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={(event) => { event.currentTarget.hidden = true; }} /> : null}
                      </span>
                      <span className="min-w-0 flex-1 break-words">
                        <span className="block text-sm font-semibold">{text.title}</span>
                        {text.body ? <span className="line-clamp-2 text-xs text-muted-foreground">{text.body}</span> : null}
                      </span>
                      {!seen.includes(item.id) ? <Unread label={t.unreadItem} /> : null}
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
      </Tabs.Content>
    </Tabs.Root>
  );

  if (!desktop) {
    return (
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
          containerClassName="items-end justify-items-stretch overflow-hidden p-0"
          className="max-h-[min(76dvh,36rem)] max-w-none rounded-b-none rounded-t-2xl p-0 pb-[env(safe-area-inset-bottom)]"
        >
          <DialogTitle className="px-5 pb-3 pr-14 pt-5 font-display text-xl">{t.title}</DialogTitle>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t.title}
          align="end"
          collisionPadding={12}
          sideOffset={10}
          className="nav-pop z-(--z-header) max-h-[min(32rem,var(--radix-popover-content-available-height))] w-[min(25rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card shadow-overlay outline-none"
        >
          <h2 className="px-5 pb-3 pt-5 font-display text-xl">{t.title}</h2>
          {content}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Status({ children }: { children: string }) {
  return <p role="status" className="p-3 text-sm text-muted-foreground">{children}</p>;
}

function Retry({ text, label, onClick }: { text: string; label: string; onClick: () => void }) {
  return (
    <div className="p-3">
      <Status>{text}</Status>
      <Button variant="outline" onClick={onClick}>{label}</Button>
    </div>
  );
}

function Unread({ label, inline = false }: { label: string; inline?: boolean }) {
  return <span className={inline ? "ms-1.5 inline-block size-1.5 rounded-full bg-destructive align-middle" : "size-2 shrink-0 rounded-full bg-destructive"}><span className="sr-only">{label}</span></span>;
}
