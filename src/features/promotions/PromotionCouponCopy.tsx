import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { promotionsApi } from "@/api/endpoints/promotions";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

type CouponCopyProps = { code: string } & (
  { promotionId: number; surface?: "image" } | { surface: "notification" | "notification-image"; promotionId?: never }
);

export function PromotionCouponCopy({ code, promotionId, surface }: CouponCopyProps) {
  const onImage = surface === "image" || surface === "notification-image";
  const inNotification = surface === "notification";
  const { lang } = useT();
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(null);
  const label = lang === "zh-CN" ? "复制优惠码" : lang === "km" ? "ចម្លងកូដ" : "Copy code";
  const feedback = lang === "zh-CN"
    ? copyStatus === "copied" ? "优惠码已复制"
      : copyStatus === "failed" ? (onImage ? "复制失败，请重试" : "复制失败，请选中优惠码后手动复制。") : ""
    : copyStatus === "copied"
      ? (lang === "km" ? "បានចម្លងកូដ" : "Code copied")
      : copyStatus === "failed"
        ? (onImage
          ? (lang === "km" ? "មិនអាចចម្លងបាន" : "Couldn’t copy")
          : (lang === "km" ? "សូមជ្រើសរើស និងចម្លងកូដ" : "Select the code to copy it manually."))
        : "";

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("copied");
      if (promotionId !== undefined) void promotionsApi.click(promotionId);
    } catch {
      setCopyStatus("failed");
    }
  }

  if (onImage) {
    return (
      <div className={cn("absolute top-2 z-10", surface === "image" ? "right-[3.75rem]" : "right-2")}>
        <button
          type="button"
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-slate-950/65 px-3 text-xs font-semibold text-white shadow-sm backdrop-blur-sm transition-colors hover:bg-slate-950/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-sm"
          onClick={() => void copyCode()}
        >
          {copyStatus === "copied" ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          <span className="@max-[11rem]/promo:sr-only">{feedback || label}</span>
        </button>
        <span role="status" className="sr-only">{feedback}</span>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-3 px-4 py-2 text-sm", inNotification ? "rounded-lg border border-border bg-muted text-foreground" : "justify-center text-white")}>
      <code className="min-w-0 break-all font-semibold tracking-wide">{code}</code>
      <button type="button" className={cn("min-h-11 rounded-md px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2", inNotification ? "border border-border bg-card text-primary focus-visible:outline-ring" : "bg-white text-slate-900 focus-visible:outline-white")} onClick={() => void copyCode()}>
        {label}
      </button>
      <span role="status">{feedback}</span>
    </div>
  );
}
