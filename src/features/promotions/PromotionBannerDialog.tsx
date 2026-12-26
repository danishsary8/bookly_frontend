import { useState } from "react";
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
  const { title, body, cta } = promotionText(promotion, lang);
  const [copyStatus, setCopyStatus] = useState("");
  const coupon = promotion.coupon_code;

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus(lang === "km" ? "បានចម្លងកូដ" : "Code copied");
      void promotionsApi.click(promotion.id);
    } catch {
      setCopyStatus(lang === "km" ? "សូមជ្រើសរើស និងចម្លងកូដ" : "Select the code to copy it manually.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent
        overlayClassName="bg-slate-950/55 backdrop-blur-[5px]"
        className="max-w-[min(calc(100vw-2rem),74rem)] overflow-x-hidden rounded-[1.25rem] border-4 border-white bg-[#111936] p-0 lg:max-w-[min(64vw,74rem)] [&>button]:z-10 [&>button]:rounded-full [&>button]:bg-white [&>button]:text-slate-900"
        aria-describedby={body ? "promotion-banner-description" : undefined}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {body ? <DialogDescription id="promotion-banner-description" className="sr-only">{body}</DialogDescription> : null}
        <Link
          to={promotion.cta_url}
          aria-label={`${title} · ${cta || dict.promo.shopNow}`}
          className="block aspect-[15/8] max-h-[75dvh] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
          onClick={() => {
            void promotionsApi.click(promotion.id);
            onClose();
          }}
        >
          <img
            src={imageUrl}
            alt=""
            onError={() => onImageError(imageUrl)}
            className="block size-full object-contain"
          />
        </Link>
        {coupon ? (
          <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm text-white">
            <code className="font-semibold tracking-wide">{coupon}</code>
            <button type="button" className="min-h-11 rounded-md bg-white px-3 font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={() => void copyCode(coupon)}>
              {lang === "km" ? "ចម្លងកូដ" : "Copy code"}
            </button>
            <span role="status">{copyStatus}</span>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
