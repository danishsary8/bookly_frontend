import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { promotionText, type Promotion } from "@/api/endpoints/promotions";
import { Button } from "@/components/ui/button";
import { percentLabel } from "@/features/offers/percent";
import { orderDate } from "@/features/orders/format";
import { PromotionCouponCopy } from "@/features/promotions/PromotionCouponCopy";
import { useT } from "@/i18n";

export function NotificationAnnouncement({ promotion, onBack, onShop }: {
  promotion: Promotion;
  onBack: () => void;
  onShop: () => void;
}) {
  const { dict, lang, locale } = useT();
  const text = promotionText(promotion, lang);
  const heading = useRef<HTMLHeadingElement>(null);
  const offer = promotion.offer;
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = promotion.image_url !== failedImage ? promotion.image_url : null;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div className="grid gap-3 px-2 pb-2">
      <Button variant="ghost" className="w-fit" onClick={onBack}>
        <ArrowLeft aria-hidden="true" /> {dict.storefrontNotifications.backToAnnouncements}
      </Button>
      <h3 ref={heading} tabIndex={-1} className="break-words font-display text-lg font-semibold outline-none">{text.title}</h3>
      {image ? (
        <div className="@container/promo relative grid min-h-16 place-items-center overflow-hidden rounded-lg bg-muted">
          <img src={image} alt={text.title} className="block h-auto max-h-[40dvh] w-full object-contain"
            onError={() => setFailedImage(image)} />
          {promotion.coupon_code ? <PromotionCouponCopy code={promotion.coupon_code} surface="notification-image" /> : null}
        </div>
      ) : null}
      {text.body ? <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{text.body}</p> : null}
      {offer ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-medium text-primary">
          {Number(offer.percent_off) > 0 ? <span>{dict.promo.percentOff(percentLabel(offer.percent_off))}</span> : null}
          {offer.whole_series ? <span>{dict.promo.fullSet}</span> : null}
          {offer.free_delivery ? <span>{dict.promo.freeDelivery}</span> : null}
        </div>
      ) : null}
      {promotion.ends_at ? <p className="text-xs text-muted-foreground">{dict.promo.until(orderDate(promotion.ends_at, locale))}</p> : null}
      {!image && promotion.coupon_code ? <PromotionCouponCopy code={promotion.coupon_code} surface="notification" /> : null}
      <Button asChild className="min-h-11 whitespace-normal">
        <Link to={promotion.cta_url} onClick={onShop}>{text.cta || dict.promo.shopNow}<ArrowRight aria-hidden="true" /></Link>
      </Button>
    </div>
  );
}
