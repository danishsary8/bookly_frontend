import { lazy, Suspense, useState, type ReactElement } from "react";
import { ScanSearch, X } from "lucide-react";
import { Popover } from "radix-ui";
import { useNavigate } from "react-router-dom";
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { setSnapPhoto } from "./photo";

const loadSnapChooser = () => import("./SnapChooser");
const SnapChooser = lazy(() => loadSnapChooser().then((m) => ({ default: m.SnapChooser })));

/** False when the website was built without the cover file: then no search by photo is offered. */
export const SNAP_READY = import.meta.env.VITE_SNAP !== "off";

type SnapMenuProps = {
  /** The button that opens it. */
  children: ReactElement;
  /** Which edge of the button the panel lines up with on wide screens. */
  align?: "start" | "end";
  onOpen?: () => void;
  /** After a photo is chosen, e.g. to close the mobile menu. */
  onNavigate?: () => void;
};

/** Asks for a photo (a sheet on phones, a panel under the search field on wide screens), then opens /search/photo. */
export function SnapMenu({ children, align = "end", onOpen, onNavigate }: SnapMenuProps) {
  const { dict } = useT();
  const navigate = useNavigate();
  const wide = useMediaQuery("(min-width: 48rem)");
  const [open, setOpen] = useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    if (next) onOpen?.();
  };
  const onPhoto = (file: File) => {
    setSnapPhoto(file);
    setOpen(false);
    navigate("/search/photo");
    onNavigate?.();
  };

  if (!wide)
    return (
      <Drawer open={open} onOpenChange={change}>
        <DrawerTrigger asChild>{children}</DrawerTrigger>
        <DrawerContent side="bottom">
          <DrawerHeader>
            <DrawerTitle>{dict.snap.title}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="grid gap-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <DrawerDescription className="text-[15px]">{dict.snap.lead}</DrawerDescription>
            {open ? <Suspense fallback={null}><SnapChooser onPhoto={onPhoto} /></Suspense> : null}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    );
  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={dict.snap.title}
          align={align}
          sideOffset={6}
          collisionPadding={16}
          className="ui-pop z-(--z-drawer) w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-overlay outline-none"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl leading-tight">{dict.snap.title}</h2>
            <Popover.Close
              aria-label={dict.ui.close}
              className="-my-2 -mr-2 grid size-11 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-5" aria-hidden="true" />
            </Popover.Close>
          </div>
          {open ? <Suspense fallback={null}><SnapChooser onPhoto={onPhoto} /></Suspense> : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** The lens at the end of a search field. The field needs room for it on the right (3rem). */
export function SnapFieldButton({ className, ...menu }: Omit<SnapMenuProps, "children"> & { className?: string }) {
  const { dict } = useT();
  if (!SNAP_READY) return null;
  const preload = () => {
    void loadSnapChooser();
  };
  return (
    <SnapMenu {...menu}>
      <button
        type="button"
        aria-label={dict.snap.title}
        title={dict.snap.title}
        onPointerEnter={preload}
        onFocus={preload}
        className={cn(
          "absolute inset-y-px right-px grid w-11 place-items-center rounded-r-[5px] border-l border-border text-primary outline-none transition-colors duration-150",
          "hover:bg-lapis-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=open]:bg-lapis-tint",
          className,
        )}
      >
        <ScanSearch className="size-5" aria-hidden="true" />
      </button>
    </SnapMenu>
  );
}
