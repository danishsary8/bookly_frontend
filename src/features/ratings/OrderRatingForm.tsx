import { useState } from "react";
import { m } from "motion/react";
import { CheckCircle2, Pencil, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/stores/toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ratingsApi, type OrderRating } from "@/api/endpoints/ratings";
import { ApiError } from "@/api/errors";
import { StarRatingInput } from "@/components/ratings/StarRatingInput";
import { TextField } from "@/components/form/Field";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/error-state";
import { useT } from "@/i18n";
import { useSession } from "@/api/session";
import type { Customer } from "@/api/types";

/** Saved: a calm confirmation with the stars and comment, and Edit while the 7 days last (owner 2026-12-01). */
function Saved({ rating, onEdit }: { rating: OrderRating; onEdit?: () => void }) {
  const { dict } = useT();
  const t = dict.ratings;
  const stars = rating.stars ?? 0;
  return (
    <m.section
      aria-labelledby="order-rating-done"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="grid gap-3 rounded-lg border border-success/30 bg-success-tint p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="order-rating-done" className="flex items-center gap-2.5 font-display text-xl">
          <CheckCircle2 className="size-6 shrink-0 text-success" aria-hidden="true" />
          {t.thanks}
        </h2>
        {onEdit ? (
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            <Pencil aria-hidden="true" /> {t.editRating}
          </Button>
        ) : null}
      </div>
      <p className="flex items-center gap-1" aria-label={t.ratedLabel.replace("{n}", String(stars))}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} aria-hidden="true" className={cn("size-5", n <= stars ? "fill-[#B7791F] text-[#B7791F]" : "text-muted-foreground/40")} />
        ))}
      </p>
      {rating.comment ? <p className="text-[15px] text-foreground">“{rating.comment}”</p> : null}
      {onEdit ? <p className="text-sm text-muted-foreground">{t.editWindow}</p> : null}
    </m.section>
  );
}

function Editor({ id, rating }: { id: number; rating: OrderRating | null }) {
  const { dict } = useT();
  const client = useQueryClient();
  const [stars, setStars] = useState(rating?.stars ?? 0);
  const [comment, setComment] = useState(rating?.comment ?? "");
  // A saved rating shows as the confirmation card; Edit opens the form again.
  const [editing, setEditing] = useState(!rating);
  const save = useMutation({
    mutationFn: () => ratingsApi.save(id, { stars, comment: comment.trim() || null }, !!rating),
    onSuccess: () => {
      toast.success(dict.ratings.savedToast);
      setEditing(false);
      void client.invalidateQueries({ queryKey: ["order-rating", id] });
    },
  });
  const shown: OrderRating | null = save.isSuccess ? ({ ...(rating ?? {}), stars, comment: comment.trim() || null, can_edit: true } as OrderRating) : rating;
  if (shown && !editing) return <Saved rating={shown} onEdit={shown.can_edit ? () => setEditing(true) : undefined} />;
  return <form className="grid gap-4 rounded-lg border border-border bg-card p-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
    <h2 className="font-display text-xl">{dict.ratings.rateOrder}</h2>
    <StarRatingInput value={stars} onChange={setStars} />
    <TextField label={dict.ratings.comment} value={comment} maxLength={500} onChange={(event) => setComment(event.target.value)} />
    <p className="text-sm text-muted-foreground">{dict.ratings.editWindow}</p>
    {save.isError ? <p role="alert" className="text-destructive">{ApiError.from(save.error).message}</p> : null}
    <Button type="submit" disabled={stars === 0} loading={save.isPending}>{dict.ratings.save}</Button>
  </form>;
}

export function OrderRatingForm({ orderId }: { orderId: number }) {
  const customerId = useSession<Customer>("customer")?.user.id;
  const query = useQuery({ queryKey: ["order-rating", orderId, customerId], queryFn: () => ratingsApi.own(orderId), enabled: !!customerId });
  if (!customerId) return null;
  if (query.isError) return <InlineError error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending) return null;
  return <Editor key={`${customerId}:${query.data?.id ?? "new"}:${query.data?.stars}`} id={orderId} rating={query.data} />;
}
