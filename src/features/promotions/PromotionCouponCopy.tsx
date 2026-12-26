import { useState } from "react";
import { promotionsApi } from "@/api/endpoints/promotions";
import { useT } from "@/i18n";

export function PromotionCouponCopy({ code, promotionId }: { code: string; promotionId: number }) {
  const { lang } = useT();
  const [copyStatus, setCopyStatus] = useState("");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus(lang === "km" ? "បានចម្លងកូដ" : "Code copied");
      void promotionsApi.click(promotionId);
    } catch {
      setCopyStatus(lang === "km" ? "សូមជ្រើសរើស និងចម្លងកូដ" : "Select the code to copy it manually.");
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm text-white">
      <code className="font-semibold tracking-wide">{code}</code>
      <button type="button" className="min-h-11 rounded-md bg-white px-3 font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={() => void copyCode()}>
        {lang === "km" ? "ចម្លងកូដ" : "Copy code"}
      </button>
      <span role="status">{copyStatus}</span>
    </div>
  );
}
