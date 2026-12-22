import { useState } from "react";
import type { BookCard as Book } from "@/api/types";
import { useT } from "@/i18n";

const DIGITAL = new Set(["ebook", "audiobook"]);

/** Pre-order (with the release date) or digital-only, from the card fields alone; null for an ordinary book. */
export function useAvailability(book: Book): string | null {
  const { dict, locale } = useT();
  const [now] = useState(() => Date.now()); // when the card first rendered (render stays pure)
  const release = book.publish_date ? Date.parse(book.publish_date) : NaN;
  if (!Number.isNaN(release) && release > now) {
    return dict.catalogue.preorderOn(new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(release));
  }
  const formats = book.formats ?? [];
  if (formats.length > 0 && formats.every((f) => DIGITAL.has(f))) return formats.every((f) => f === "ebook") ? dict.catalogue.ebookOnly : dict.catalogue.digitalOnly;
  return null;
}
