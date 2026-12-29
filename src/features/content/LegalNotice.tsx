import { legal, shop } from "@/content/shop";
import { useT } from "@/i18n";

/** Who the page is from and when it last changed (src/content/shop.ts). */
export function LegalNotice() {
  const { lang, locale } = useT();
  const updated = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(legal.updated));
  const label = lang === "zh-CN" ? "最后更新：" : lang === "km" ? "ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ " : "Last updated ";
  return (
    <p className="text-sm text-muted-foreground">
      {shop.name} · {label}<time dateTime={legal.updated}>{updated}</time>
    </p>
  );
}
