import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { CORNERS, KEY_STEP, moveBox, moveCorner, type Corner } from "./frame";
import type { Box } from "./snapClient";

/*
 * The shopper's photo with a frame around the part to search. Drag a corner, or the whole frame once it is smaller than
 * the photo; arrow keys move a focused corner.
 */

const LOOKS: Record<Corner, string> = {
  nw: "-translate-x-3 -translate-y-3 cursor-nwse-resize [&>span]:left-3 [&>span]:top-3 [&>span]:border-l-4 [&>span]:border-t-4 [&>span]:rounded-tl-md",
  ne: "-translate-x-8 -translate-y-3 cursor-nesw-resize [&>span]:right-3 [&>span]:top-3 [&>span]:border-r-4 [&>span]:border-t-4 [&>span]:rounded-tr-md",
  sw: "-translate-x-3 -translate-y-8 cursor-nesw-resize [&>span]:bottom-3 [&>span]:left-3 [&>span]:border-b-4 [&>span]:border-l-4 [&>span]:rounded-bl-md",
  se: "-translate-x-8 -translate-y-8 cursor-nwse-resize [&>span]:bottom-3 [&>span]:right-3 [&>span]:border-b-4 [&>span]:border-r-4 [&>span]:rounded-br-md",
};
type FocusFrameProps = { src: string; box: Box; onChange: (box: Box) => void; busy: boolean; onUnreadable?: () => void };

export function FocusFrame({ src, box, onChange, busy, onUnreadable }: FocusFrameProps) {
  const { dict } = useT();
  const t = dict.snap;
  const hint = useId();
  const [drag, setDrag] = useState<{ x: number; y: number; box: Box } | null>(null);
  const whole = box.width > 0.999 && box.height > 0.999;

  const grab = (apply: (start: Box, dx: number, dy: number) => Box) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDrag({ x: event.clientX, y: event.clientY, box });
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const size = event.currentTarget.closest("[data-frame]")?.getBoundingClientRect();
      if (!drag || !size?.width || !size.height) return;
      onChange(apply(drag.box, (event.clientX - drag.x) / size.width, (event.clientY - drag.y) / size.height));
    },
    onPointerUp: () => setDrag(null),
    onPointerCancel: () => setDrag(null),
  });
  const onKeyDown = (corner: Corner) => (event: KeyboardEvent) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!move) return;
    event.preventDefault();
    onChange(moveCorner(box, corner, move[0] * KEY_STEP, move[1] * KEY_STEP));
  };

  const place = { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` };
  return (
    <div data-frame="" className="relative w-fit max-w-full select-none">
      <img src={src} alt={t.yourPhoto} draggable={false} onError={onUnreadable} className="block max-h-56 max-w-full md:max-h-[min(24rem,45dvh)] rounded-md" />
      <div className="absolute inset-0 overflow-hidden rounded-md">
        <div
          {...(whole ? {} : grab(moveBox))}
          style={place}
          className={cn("absolute overflow-hidden rounded-md", whole ? null : "cursor-move touch-none shadow-[0_0_0_100vmax_var(--scrim)]")}
        >
          {busy ? <span className="snap-sweep" aria-hidden="true" /> : null}
        </div>
      </div>
      <span id={hint} hidden>{t.cornerKeys}</span>
      {CORNERS.map((corner) => (
        <button
          key={corner}
          type="button"
          aria-label={t.corner[corner]}
          aria-describedby={hint}
          {...grab((start, dx, dy) => moveCorner(start, corner, dx, dy))}
          onKeyDown={onKeyDown(corner)}
          style={{ left: `${(box.x + (corner.endsWith("e") ? box.width : 0)) * 100}%`, top: `${(box.y + (corner.startsWith("s") ? box.height : 0)) * 100}%` }}
          className={cn("absolute size-11 touch-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring", LOOKS[corner])}
        >
          <span className="absolute size-6 border-white drop-shadow-[0_0_2px_rgb(0_0_0/0.9)]" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
