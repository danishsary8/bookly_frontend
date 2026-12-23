import { useEffect, useEffectEvent, useState, type ChangeEvent, type DragEvent } from "react";
import { Barcode, Camera, ImageUp, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { warmUp } from "./snapClient";

/*
 * Where the shopper gives a photo: camera and gallery buttons on touch screens; drop, paste or choose with a mouse.
 * Used in the panel behind the search field's lens button and on /search/photo when there is no photo yet.
 */

/** Phones sometimes leave the type of a HEIC photo empty, so the name counts too. */
const isPhoto = (file: File) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif|heic|heif)$/i.test(file.name);

function PhotoInput({ label, icon: Icon, primary, camera, onChange }: { label: string; icon: typeof Camera; primary: boolean; camera?: boolean; onChange: (event: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className={cn(buttonVariants({ variant: primary ? "default" : "outline", size: "lg" }), "cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background")}>
      <Icon aria-hidden="true" />
      {label}
      <input type="file" accept="image/*" capture={camera ? "environment" : undefined} className="sr-only" onChange={onChange} />
    </label>
  );
}

export function SnapChooser({ onPhoto, className }: { onPhoto: (file: File) => void; className?: string }) {
  const { dict } = useT();
  const t = dict.snap;
  const touch = useMediaQuery("(pointer: coarse)");
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState(false);

  const take = (files: FileList | null | undefined) => {
    const file = files?.[0];
    if (!file) return;
    setRefused(!isPhoto(file));
    if (isPhoto(file)) onPhoto(file);
  };
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    take(event.target.files);
    event.target.value = ""; // so the same photo can be chosen twice
  };

  useEffect(warmUp, []);

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (!event.clipboardData?.files.length) return; // text goes where it was meant to
    event.preventDefault();
    take(event.clipboardData.files);
  });
  useEffect(() => {
    const listener = (event: ClipboardEvent) => onPaste(event);
    // A photo dropped beside the box would make the browser leave the page.
    const stay = (event: globalThis.DragEvent) => event.preventDefault();
    document.addEventListener("paste", listener);
    window.addEventListener("dragover", stay);
    window.addEventListener("drop", stay);
    return () => {
      document.removeEventListener("paste", listener);
      window.removeEventListener("dragover", stay);
      window.removeEventListener("drop", stay);
    };
  }, []);

  return (
    <div className={cn("grid gap-4", className)}>
      {touch ? (
        <div className="grid gap-3">
          <PhotoInput label={t.take} icon={Camera} primary camera onChange={onChange} />
          <PhotoInput label={t.choose} icon={ImageUp} primary={false} onChange={onChange} />
        </div>
      ) : (
        <div
          onDragOver={(event: DragEvent) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event: DragEvent) => {
            event.preventDefault();
            setOver(false);
            take(event.dataTransfer.files);
          }}
          data-over={over || undefined}
          className="grid justify-items-center gap-1 rounded-lg border border-dashed border-input bg-background px-4 py-7 text-center transition-colors duration-150 data-over:border-primary data-over:bg-lapis-tint"
        >
          <ImageUp className="mb-2 size-9 text-primary" strokeWidth={1.5} aria-hidden="true" />
          <p className="font-semibold">{t.drop}</p>
          <p className="mb-4 text-sm text-muted-foreground">{t.paste}</p>
          <PhotoInput label={t.choose} icon={ImageUp} primary onChange={onChange} />
        </div>
      )}
      {refused ? <p role="alert" className="text-sm font-semibold text-destructive">{t.notPhoto}</p> : null}
      <ul className="grid gap-2 text-sm text-muted-foreground [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-primary">
        <li className="flex items-center gap-2.5"><Barcode aria-hidden="true" />{t.barcodeTip}</li>
        <li className="flex items-center gap-2.5"><ShieldCheck aria-hidden="true" />{t.private}</li>
      </ul>
    </div>
  );
}
