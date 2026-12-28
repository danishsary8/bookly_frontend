import { m } from "motion/react";
import { RadioGroup } from "radix-ui";
import { useId } from "react";
import { accountApi } from "@/api/endpoints/account";
import { getSession } from "@/api/session";
import type { Customer } from "@/api/types";
import { transitions } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { chinesePreviewEnabled, useT, type Language } from "@/i18n";

const options = [
  { value: "en", code: "EN", label: "English", flag: "gb", disabled: false },
  { value: "km", code: "KH", label: "ភាសាខ្មែរ", flag: "kh", disabled: false },
  { value: "zh-CN", code: "CH", label: "简体中文", flag: "cn", disabled: !chinesePreviewEnabled },
] as const;

export function LanguageSwitch({ className }: { className?: string }) {
  const { lang, setLanguage, dict } = useT();
  const layoutId = `language-${useId()}`;

  const handleChange = (value: Language) => {
    setLanguage(value);
    const session = getSession<Customer>("customer");
    if (session && value !== "zh-CN") {
      accountApi.updateProfile({ locale: value }).catch(() => {
        // Ignored: network issues do not block local language switch
      });
    }
  };

  return (
    <RadioGroup.Root
      value={lang}
      onValueChange={(value) => {
        const option = options.find((item) => item.value === value);
        if (option && !option.disabled) handleChange(option.value);
      }}
      aria-label={dict.language.label}
      orientation="horizontal"
      className={cn("inline-flex h-11 items-center rounded-lg border border-border bg-card p-1", className)}
    >
      {options.map((option) => {
        const active = lang === option.value;
        return (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            aria-label={option.label}
            disabled={option.disabled}
            className={cn(
              "relative grid h-9 min-w-16 place-items-center whitespace-nowrap rounded-md px-2.5 text-sm font-semibold transition-colors duration-150",
              "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card",
              active ? "text-primary-foreground" : "text-muted-foreground",
              option.disabled ? "cursor-not-allowed opacity-50" : !active && "hover:text-foreground",
            )}
          >
            {active ? (
              <m.span layoutId={layoutId} transition={transitions.toggle} className="absolute inset-0 rounded-md bg-primary" aria-hidden="true" />
            ) : null}
            <span className="relative inline-flex items-center gap-2">
              <img src={`/icons/language/${option.flag}.svg`} alt="" width="20" height="15" className="h-auto w-5 rounded-sm" />
              {option.code}
            </span>
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}
