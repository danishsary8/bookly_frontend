import { useState } from "react";
import { promotionsApi } from "@/api/endpoints/promotions";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

type CouponCopyProps = { code: string } & (
  { promotionId: number; surface?: never } | { surface: "notification"; promotionId?: never }
);

export function PromotionCouponCopy({ code, promotionId, surface }: CouponCopyProps) {
  const inNotification = surface === "notification";
  const { lang } = useT();
  const [copyStatus, setCopyStatus] = useState("");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus(lang === "km" ? "បានចម្លងកូដ" : "Code copied");
      if (promotionId !== undefined) void promotionsApi.click(promotionId);
    } catch {
      setCopyStatus(lang === "km" ? "សូមជ្រើសរើស និងចម្លងកូដ" : "Select the code to copy it manually.");
    }
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-3 px-4 py-2 text-sm", inNotification ? "rounded-lg border border-border bg-muted text-foreground" : "justify-center text-white")}>
      <code className="min-w-0 break-all font-semibold tracking-wide">{code}</code>
      <button type="button" className={cn("min-h-11 rounded-md px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2", inNotification ? "border border-border bg-card text-primary focus-visible:outline-ring" : "bg-white text-slate-900 focus-visible:outline-white")} onClick={() => void copyCode()}>
        {lang === "km" ? "ចម្លងកូដ" : "Copy code"}
      </button>
      <span role="status">{copyStatus}</span>
    </div>
  );
}
