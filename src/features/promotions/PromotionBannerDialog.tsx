import { useState } from "react";
import { PromotionCouponCopy } from "./PromotionCouponCopy";
import { Link } from "react-router-dom";
import { promotionsApi, promotionText, type Promotion } from "@/api/endpoints/promotions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n";

export function PromotionBannerDialog({ promotion, imageUrl, open, onClose, onImageError }: {
  promotion: Promotion;
  imageUrl: string;
  open: boolean;
  onClose: () => void;
  onImageError: (url: string) => void;
}) {
  const { dict, lang } = useT();
  const [imageSize, setImageSize] = useState<{ url: string; ratio: number } | null>(null);
  const imageRatio = imageSize?.url === imageUrl ? imageSize.ratio : 15 / 8;
  const { title, body, cta } = promotionText(promotion, lang);
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent
        overlayClassName="bg-slate-950/55 backdrop-blur-[5px]"
        style={{ width: `max(7rem, calc(75dvh * ${imageRatio} + 8px))` }}
        className="@container/promo max-w-[min(calc(100vw-2rem),74rem)] overflow-hidden rounded-[1.25rem] border-4 border-white bg-[#111936] p-0 lg:max-w-[min(64vw,74rem)] [&>button]:z-10 [&>button]:rounded-full [&>button]:bg-white [&>button]:text-slate-900"
        aria-describedby={body ? "promotion-banner-description" : undefined}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {body ? <DialogDescription id="promotion-banner-description" className="sr-only">{body}</DialogDescription> : null}
        <Link
          to={promotion.cta_url}
          aria-label={`${title} · ${cta || dict.promo.shopNow}`}
          className="grid min-h-16 place-items-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
          onClick={() => {
            void promotionsApi.click(promotion.id);
            onClose();
          }}
        >
          <img
            src={imageUrl}
            alt=""
            onLoad={({ currentTarget: image }) => {
              if (image.naturalHeight > 0) setImageSize({ url: imageUrl, ratio: image.naturalWidth / image.naturalHeight });
            }}
            onError={() => onImageError(imageUrl)}
            className="block h-auto max-h-[75dvh] w-full object-contain"
          />
        </Link>
        {promotion.coupon_code ? <PromotionCouponCopy code={promotion.coupon_code} promotionId={promotion.id} surface="image" /> : null}
      </DialogContent>
    </Dialog>
  );
}
