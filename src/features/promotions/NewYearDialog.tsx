import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { catalogQueries } from "@/api/endpoints/catalog";
import { promotionsApi } from "@/api/endpoints/promotions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n";

const featuredBooks = [
  { id: 408, title: "Atomic Habits", author: "James Clear" },
  { id: 409, title: "The 48 Laws of Power", author: "Robert Greene" },
];

export function NewYearDialog({ open, code, id, onClose }: {
  open: boolean;
  code: string;
  id: number;
  onClose: () => void;
}) {
  const { lang } = useT();
  const khmer = lang === "km";
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const { data } = useQuery({
    ...catalogQueries.books({ ids: "408,409", per_page: 2 }),
    enabled: open,
  });

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState("copied");
      void promotionsApi.click(id);
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <DialogContent
        overlayClassName="bg-slate-950/55 backdrop-blur-[5px]"
        className="max-w-[min(calc(100vw-2rem),62rem)] overflow-x-hidden rounded-2xl border-4 border-white bg-[#fff3e3] p-0 text-[#141d49] [&>button]:z-10 [&>button]:rounded-full [&>button]:bg-white [&>button]:text-[#141d49]"
      >
        <div className="grid bg-[linear-gradient(120deg,#fff8ee,#f0d4b1)] sm:min-h-[22rem] sm:grid-cols-[1.1fr_1fr]">
          <div className="relative grid content-center gap-3 px-6 pb-6 pt-9 sm:px-9 sm:py-10">
            <p className="font-display text-xl font-semibold">Bookly</p>
            <p className="text-sm font-bold uppercase tracking-widest">{khmer ? "ឆ្នាំថ្មី ២០២៧" : "New Year 2027"}</p>
            <DialogTitle className="font-display text-[clamp(1.75rem,4vw,3.25rem)] leading-tight">
              {khmer ? "បញ្ចុះតម្លៃ ១០% លើការបញ្ជាទិញដំបូង" : "10% off your first order"}
            </DialogTitle>
            <DialogDescription className="text-[#374061]">{khmer ? "ប្រើកូដពេលទូទាត់" : "Use code at checkout"}</DialogDescription>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded-md border border-[#a83d28] bg-white px-3 py-2 font-bold tracking-wide">{code}</code>
              <button type="button" onClick={() => void copyCode()} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#a83d28] px-3 font-semibold text-white hover:bg-[#8a3120] focus-visible:outline-2 focus-visible:outline-offset-2">
                <Copy className="size-4" aria-hidden="true" />
                {khmer ? "ចម្លងកូដ" : "Copy code"}
              </button>
            </div>
            <p role="status" className="min-h-5 text-sm">{copyState === "copied"
              ? (khmer ? "បានចម្លងកូដ" : "Code copied")
              : copyState === "failed"
                ? (khmer ? "សូមជ្រើសរើស និងចម្លងកូដ" : "Select the code to copy it manually.")
                : ""}</p>
          </div>
          <div className="row-start-1 flex items-center justify-center gap-3 bg-[#b06a45]/10 px-8 py-5 sm:col-start-2 sm:px-8 sm:py-10" aria-label={khmer ? "សៀវភៅពិសេស" : "Featured books"}>
            {featuredBooks.map((book, index) => {
              const entry = data?.data.find(item => item.id === book.id && item.title?.trim() === book.title);
              return <FeaturedCover key={book.id} {...book} url={entry?.cover_image_url} second={index === 1} />;
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FeaturedCover({ title, author, url, second }: {
  title: string;
  author: string;
  url?: string | null;
  second: boolean;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string>();
  return (
    <div className={`aspect-[2/3] w-full max-w-24 overflow-hidden rounded-sm shadow-xl sm:max-w-40 ${second ? "rotate-6" : "-rotate-6"}`}>
      {url && url !== brokenUrl
        ? <img src={url} onError={() => setBrokenUrl(url)} alt={`${title} by ${author}`} className="size-full object-contain bg-white" />
        : <div className="flex size-full flex-col justify-center gap-2 bg-[#172553] p-2 text-center text-xs text-white sm:p-4 sm:text-base">
            <span className="font-display font-semibold">{title}</span>
            <span>{author}</span>
          </div>}
    </div>
  );
}
