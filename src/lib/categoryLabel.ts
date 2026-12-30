export function categoryLabel(
  category: { name?: string | null; name_km?: string | null; name_zh?: string | null } | null | undefined,
  lang: string,
): string {
  if (!category) return "";
  if (lang === "zh-CN" && category.name_zh) return category.name_zh;
  if (lang === "km" && category.name_km) return category.name_km;
  return category.name ?? "";
}
