import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Banknote, Clock, FileText, RotateCcw, Star, XCircle, QrCode } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { orderQueries } from "@/api/endpoints/orders";
import { ApiError } from "@/api/errors";
import { useSession } from "@/api/session";
import type { Customer, Order } from "@/api/types";
import { NotFoundState } from "@/components/catalog/NotFoundState";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState, InlineError } from "@/components/ui/error-state";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { BuyAgainButton } from "@/features/orders/BuyAgainButton";
import { CancelOrderDialog } from "@/features/orders/CancelOrderDialog";
import { DeliveryAddressCard, OrderItemsCard } from "@/features/orders/OrderSummary";
import { OrderTimeline } from "@/features/orders/OrderTimeline";
import { markOrderSeen } from "@/features/orders/orderNotifications";
import { RewardCouponCard } from "@/features/rewards/RewardBits";
import { orderDate } from "@/features/orders/format";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useT } from "@/i18n";
import { FreeGiftLine } from "@/features/offers/FreeGiftLine";
import { OrderRatingForm } from "@/features/ratings/OrderRatingForm";

const PAYMENT_STATUS = {
  pending: "payPending",
  succeeded: "paySucceeded",
  failed: "payFailed",
  refunded: "payRefunded",
} as const;

/** Whether a return can be asked for, and until when; only fetched for delivered orders. */
function ReturnEntry({ order }: { order: Order }) {
  const returnable = useQuery(orderQueries.returnable(order.id!));
  const { dict, locale } = useT();
  if (returnable.isPending) return <Skeleton className="h-11 w-44" />;
  if (returnable.isError) return <InlineError error={returnable.error} onRetry={() => returnable.refetch()} />;
  const r = returnable.data;
  if (r.can_request_return) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to={`/account/orders/${order.id}/return`} className={buttonVariants({ variant: "outline" })}>
          <RotateCcw aria-hidden="true" /> {dict.orders.requestReturn}
        </Link>
        {r.returnable_until ? <span className="text-sm text-muted-foreground">{dict.orders.until(orderDate(r.returnable_until, locale))}</span> : null}
      </div>
    );
  }
  return r.reason_unavailable ? <p className="text-sm text-muted-foreground">{r.reason_unavailable}</p> : null;
}

/*
 * /account/orders/:id: one order: lines and totals, delivery address, payment,
 * the status timeline, Cancel while it's pending, and the way into a return
 * once it's delivered. Delivered lines link to the book's review form. Once an order
 * has left "pending", Buy again refills the cart from it.
 */
export default function OrderDetailPage() {
  const id = Number(useParams().id);
  const valid = Number.isInteger(id) && id > 0;
  const session = useSession<Customer>("customer");
  const order = useQuery({ ...orderQueries.order(id), enabled: valid });
  const location = useLocation();
  const trackingRef = useRef<HTMLElement>(null);
  const trackingReady = Boolean(order.data && !order.isError);

  useEffect(() => {
    if (location.hash !== "#order-tracking" || !trackingReady) return;
    const frame = requestAnimationFrame(() => {
      trackingRef.current?.focus({ preventScroll: true });
      trackingRef.current?.scrollIntoView?.({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.key, trackingReady]);

  const [cancelOpen, setCancelOpen] = useState(false);
  const { dict, locale } = useT();
  const t = dict.orders;
  useDocumentTitle(order.data ? t.orderNumber(order.data.order_number ?? "") : t.order);

  useEffect(() => {
    if (order.data) markOrderSeen(session?.user?.id, order.data);
  }, [order.data, session?.user?.id]);

  if (!valid || (order.isError && ApiError.from(order.error).kind === "not_found")) {
    return <NotFoundState what={dict.nouns.whatOrder} backTo="/account/orders" backLabel={t.seeAll} />;
  }
  if (order.isError) return <ErrorState error={order.error} onRetry={() => order.refetch()} headingLevel="h1" showHomeLink={false} />;
  if (!order.data) {
    return (
      <SkeletonGroup label={t.loadingOne} className="account-pane-body">
        <Skeleton className="h-4 w-28 rounded-full" />
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-5">
          <div className="grid gap-2.5">
            <Skeleton className="h-9 w-60 max-w-full rounded-lg" />
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-4 w-36 rounded-full" />
            </div>
          </div>
          <div className="flex gap-2.5">
            <Skeleton className="h-10 w-32 rounded-lg" />
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <Skeleton className="mb-4 h-4 w-24 rounded-full" />
          <div className="grid gap-3 sm:grid-cols-4">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="grid gap-3 rounded-2xl border border-border bg-card p-5 lg:col-span-7">
            <Skeleton className="h-5 w-32 rounded-md" />
            <div className="flex items-center gap-3 border-t border-border/60 pt-3">
              <Skeleton className="h-14 w-10 shrink-0 rounded-md" />
              <div className="grid flex-1 gap-2">
                <Skeleton className="h-4 w-3/4 rounded-md" />
                <Skeleton className="h-3 w-1/3 rounded-full" />
              </div>
              <Skeleton className="h-4 w-14 rounded-md" />
            </div>
            <div className="flex items-center gap-3 border-t border-border/60 pt-3">
              <Skeleton className="h-14 w-10 shrink-0 rounded-md" />
              <div className="grid flex-1 gap-2">
                <Skeleton className="h-4 w-2/3 rounded-md" />
                <Skeleton className="h-3 w-1/4 rounded-full" />
              </div>
              <Skeleton className="h-4 w-14 rounded-md" />
            </div>
          </div>
          <div className="grid gap-3 rounded-2xl border border-border bg-card p-5 lg:col-span-5">
            <Skeleton className="h-5 w-36 rounded-md" />
            <Skeleton className="h-4 w-44 rounded-full" />
            <Skeleton className="h-3.5 w-full rounded-full" />
            <Skeleton className="h-3.5 w-2/3 rounded-full" />
          </div>
        </div>
      </SkeletonGroup>
    );
  }

  const o = order.data;
  const delivered = o.status === "delivered";
  const isKhqr = o.payment_method === "khqr";
  const awaitingKhqr = isKhqr && o.payment_status === "pending" && o.status === "pending";
  const payDueTime = o.payment_due_at
    ? new Date(o.payment_due_at).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })
    : undefined;
  const payKey = PAYMENT_STATUS[(o.payment_status ?? "pending") as keyof typeof PAYMENT_STATUS] as (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS] | undefined;
  const paymentStatusText =
    awaitingKhqr
      ? payDueTime
        ? t.payPendingKhqrBy(payDueTime)
        : t.payPendingKhqr
      : o.payment_status === "pending" && o.status === "cancelled"
        ? t.payUnpaidCancelled
        : isKhqr && o.payment_status === "pending"
          ? t.payPendingKhqr
          : payKey
            ? t[payKey]
            : o.payment_status;

  return (
    <div className="grid gap-8 lg:px-[30px]">
      <FreeGiftLine gift={o.free_gift} />
      <div className="grid gap-4">
        <Link to="/account/orders" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" /> {t.allOrders}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-2">
            <h1 className="font-display text-[2.441rem] leading-[1.1]">
              {t.order} <span className="tabular-nums">{o.order_number}</span>
            </h1>
            <p className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <OrderStatusBadge status={o.status} />
              {o.placed_at ? <span>{t.placed(orderDate(o.placed_at, locale))}</span> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {o.payment_method === "khqr" && o.payment_status === "pending" && o.status === "pending" && o.payment_due_at ? (
              <Link to={`/account/orders/${o.id}/pay`} className={buttonVariants()}>
                <QrCode aria-hidden="true" /> {t.payNow}
              </Link>
            ) : null}
            {o.status !== "pending" ? <BuyAgainButton order={o} /> : null}
            {o.status !== "cancelled" ? (
              <Link to={`/account/orders/${o.id}/invoice?autoprint=1`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
                <FileText aria-hidden="true" /> {o.payment_status === "succeeded" && o.status === "delivered" ? t.printReceipt : t.printInvoice}
              </Link>
            ) : null}
            {o.can_cancel ? (
              <Button variant="outline" onClick={() => setCancelOpen(true)}>
                <XCircle aria-hidden="true" /> {t.cancel}
              </Button>
            ) : null}
          </div>
        </div>
        {awaitingKhqr ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-tint/60 px-5 py-4"
          >
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-warning/20 text-warning-foreground">
              <Clock className="size-4.5" aria-hidden="true" />
            </span>
            <div className="grid gap-0.5 text-sm">
              <p className="font-semibold text-foreground">{t.khqrPendingBannerTitle}</p>
              <p className="text-muted-foreground">{t.khqrPendingBannerBody(payDueTime)}</p>
            </div>
          </div>
        ) : null}
        {delivered ? <ReturnEntry order={o} /> : null}
        {delivered ? <OrderRatingForm orderId={id} /> : null}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid content-start gap-6">
          {/* Where it is first: the timeline answers the first question about an order, then what was in it. */}
          <section id="order-tracking" ref={trackingRef} tabIndex={-1} aria-label={dict.storefrontNotifications.trackOrder} className="scroll-mt-28 outline-none">
            <OrderTimeline
              history={o.status_history ?? []}
              status={o.status}
              paymentMethod={o.payment_method}
              paymentStatus={o.payment_status}
              estimatedDelivery={o.estimated_delivery}
            />
          </section>
          <OrderItemsCard
            order={o}
            totalLabel={o.payment_status === "succeeded" ? t.totalPaid : t.total}
            itemAction={
              delivered
                ? (item) => (
                    item.book_id ? <Link to={`/books/${item.book_id}#your-review`} className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline">
                      <Star className="size-4" aria-hidden="true" /> {t.reviewBook}
                    </Link> : null
                  )
                : undefined
            }
          />
        </div>
        <div className="grid content-start gap-6">
          <RewardCouponCard coupon={o.reward_coupon} />
          <DeliveryAddressCard address={o.shipping_address} title={t.deliveryAddress} />
          {o.delivery_note ? (
            <section aria-labelledby="delivery-note" className="grid gap-2 shop-card rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 id="delivery-note" className="font-display text-[1.563rem] leading-tight">{t.deliveryNote}</h2>
              <p className="text-muted-foreground whitespace-pre-wrap">{o.delivery_note}</p>
            </section>
          ) : null}
          <section aria-labelledby="order-payment" className="grid gap-2 shop-card rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 id="order-payment" className="flex items-center gap-2 font-display text-[1.563rem] leading-tight">
              {isKhqr ? <QrCode className="size-5 text-primary" aria-hidden="true" /> : <Banknote className="size-5 text-primary" aria-hidden="true" />} {t.payment}
            </h2>
            <p className="font-semibold">{isKhqr ? dict.checkoutPage.khqr : o.payment_method === "card" ? dict.checkoutPage.card : t.cashOnDelivery}</p>
            <p className="text-sm leading-relaxed text-muted-foreground">{paymentStatusText}</p>
          </section>
        </div>
      </div>

      {o.can_cancel ? <CancelOrderDialog order={o} open={cancelOpen} onOpenChange={setCancelOpen} /> : null}
    </div>
  );
}
