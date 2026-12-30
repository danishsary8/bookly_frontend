import { AdminFormDialogContent as DialogContent } from "@/features/admin/AdminFormDialog";
import { formatUsd } from "@/stores/currency";
import { ResultSummary } from "@/features/admin/reportKit";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleSlash, Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { promotionQueries, promotionsApi, type PromotionInput, type PromotionStatus, type StaffPromotion } from "@/api/endpoints/promotions";
import { opsQueries } from "@/api/endpoints/staffOps";
import { ApiError } from "@/api/errors";
import { SelectField, TextAreaField, TextField } from "@/components/form/Field";
import { FormAlert } from "@/components/form/FormAlert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUploadField } from "@/components/ui/ImageUploadField";
import { Switch } from "@/components/ui/switch";
import { AdminPage } from "@/features/admin/AdminPage";
import { ListState, TableCard, td, th, thead } from "@/features/admin/listKit";
import { useStaff } from "@/features/admin/staffSession";
import { orderDate } from "@/features/orders/format";
import { toast } from "@/stores/toast";

/*
 * /admin/promotions (owner 2026-11-12): the pop-up the shop shows between two dates, and a small reminder in the cart
 * and at checkout. Staff write the text (English, Khmer optional), choose the dates, link an offer (optional: the
 * pop-up then shows its percent and free delivery) and switch it on or off. The newest live promotion is the one
 * shown. Each row carries its results: times shown, button uses, and the linked offer's orders and revenue while the
 * promotion ran.
 */

const STATUS: Record<PromotionStatus, { label: string; tone: "success" | "info" | "neutral"; live?: boolean }> = {
  live: { label: "Showing", tone: "success", live: true },
  scheduled: { label: "Scheduled", tone: "info", live: true },
  hidden: { label: "Hidden", tone: "neutral" },
  ended: { label: "Ended", tone: "neutral" },
};

const toLocalInput = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";
const rate = (clicks: number, views: number) => (views > 0 ? `${Math.round((clicks / views) * 100)}%` : "—");

export default function PromotionsAdminPage() {
  const queryClient = useQueryClient();
  const isAdmin = useStaff()?.user.role === "admin";
  const promotions = useQuery(promotionQueries.staffList());
  const list = promotions.data?.data ?? [];
  const [editing, setEditing] = useState<StaffPromotion | "new" | null>(null);
  const [deleting, setDeleting] = useState<StaffPromotion | null>(null);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["staff", "promotions"] });
    void queryClient.invalidateQueries({ queryKey: ["promotions", "current"] });
  };

  const toggle = useMutation({
    mutationFn: ({ promotion, on }: { promotion: StaffPromotion; on: boolean }) => promotionsApi.update(promotion.id, { is_active: on }),
    onSuccess: (saved) => {
      refresh();
      toast.success(saved.is_active ? `${saved.title_en} is switched on` : `${saved.title_en} is hidden`);
    },
    onError: (err) => toast.error(ApiError.from(err).message),
  });
  const remove = useMutation({
    mutationFn: (promotion: StaffPromotion) => promotionsApi.remove(promotion.id),
    onSuccess: () => {
      refresh();
      toast.success("Promotion deleted");
      setDeleting(null);
    },
    onError: (err) => toast.error(ApiError.from(err).message),
  });

  return (
    <AdminPage
      title="Promotions"
      lead="The pop-up shoppers see, with its dates. The newest one that is showing wins; the cart and checkout carry a small reminder."
      actions={
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" /> New promotion
        </Button>
      }
    >
      {promotions.data && list.length > 0 ? <ResultSummary items={[
        { label: "Times shown", value: list.reduce((total, promotion) => total + promotion.views, 0).toLocaleString("en-US") },
        { label: "Button uses", value: list.reduce((total, promotion) => total + promotion.clicks, 0).toLocaleString("en-US") },
        { label: "Linked campaign revenue", value: formatUsd(list.filter((promotion) => promotion.offer_id !== null || promotion.coupon_id != null).reduce((total, promotion) => total + Number(promotion.revenue_usd), 0)) },
      ]} /> : null}
      <ListState query={promotions} empty={{ when: list.length === 0, icon: Megaphone, title: "No promotions yet", description: "Create one to announce a sale or a set offer." }}>
        <TableCard minWidth={980}>
          <thead className={thead}>
            <tr>
              <th scope="col" className={th}>Promotion</th>
              <th scope="col" className={th}>Status</th>
              <th scope="col" className={th}>Dates</th>
              <th scope="col" className={`${th} text-right`}>Shown</th>
              <th scope="col" className={`${th} text-right`}>Button used</th>
              <th scope="col" className={`${th} text-right`}>Orders</th>
              <th scope="col" className={`${th} text-right`}>Revenue</th>
              <th scope="col" className={th}>On</th>
              <th scope="col" className={th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.map((p) => {
              const status = STATUS[p.status] ?? STATUS.hidden;
              return (
                <tr key={p.id}>
                  <th scope="row" className={`${td} max-w-[20rem] font-semibold`}>
                    {p.title_en}
                    <span className="mt-0.5 block text-sm font-normal text-muted-foreground">{p.coupon_code ? `Coupon: ${p.coupon_code}` : p.offer_name ? `Offer: ${p.offer_name}` : "Announcement"} · opens {p.cta_url}</span>
                  </th>
                  <td className={td}>
                    <Badge tone={status.tone} shape={status.live ? "tint" : "outline"}>
                      {status.live ? <CheckCircle2 aria-hidden="true" /> : <CircleSlash aria-hidden="true" />} {status.label}
                    </Badge>
                  </td>
                  <td className={`${td} whitespace-nowrap text-sm text-muted-foreground`}>
                    {p.starts_at ? orderDate(p.starts_at) : "Now"} – {p.ends_at ? orderDate(p.ends_at) : "no end"}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{p.views}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {p.clicks} <span className="text-sm text-muted-foreground">({rate(p.clicks, p.views)})</span>
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{(p.offer_id || p.coupon_id) ? p.orders_count : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{(p.offer_id || p.coupon_id) ? `$${p.revenue_usd}` : "—"}</td>
                  <td className={td}>
                    <Switch
                      checked={p.is_active}
                      disabled={toggle.isPending}
                      aria-label={`${p.is_active ? "Hide" : "Show"} ${p.title_en}`}
                      onCheckedChange={(on) => toggle.mutate({ promotion: p, on })}
                    />
                  </td>
                  <td className={td}>
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" aria-label={`Edit ${p.title_en}`} onClick={() => setEditing(p)}>
                        <Pencil aria-hidden="true" />
                      </Button>
                      {isAdmin ? <Button size="icon" variant="ghost" aria-label={`Delete ${p.title_en}`} onClick={() => setDeleting(p)}>
                        <Trash2 aria-hidden="true" />
                      </Button> : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableCard>
      </ListState>

      {editing ? <PromotionDialog promotion={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} /> : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.title_en ?? "promotion"}?`}
        description="Its results (times shown, button uses) are deleted with it. To stop showing it, switch it off instead."
        confirmLabel="Delete promotion"
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </AdminPage>
  );
}

type Values = {
  title_en: string;
  title_km: string;
  title_zh: string;
  body_en: string;
  body_km: string;
  body_zh: string;
  image_url: string;
  cta_label_en: string;
  cta_label_km: string;
  cta_label_zh: string;
  cta_url: string;
  offer_id: string;
  coupon_id: string;
  kind: "announcement" | "offer" | "coupon";
  starts_at: string;
  ends_at: string;
  is_active: boolean;
};
type Errors = Partial<Record<keyof Values | "form", string>>;
const FIELDS = ["title_en", "title_km", "title_zh", "body_en", "body_km", "body_zh", "image_url", "cta_label_en", "cta_label_km", "cta_label_zh", "cta_url", "offer_id", "coupon_id", "starts_at", "ends_at"] as const;

function PromotionDialog({ promotion, onClose, onSaved }: { promotion: StaffPromotion | null; onClose: () => void; onSaved: () => void }) {

  const [v, setV] = useState<Values>({
    title_en: promotion?.title_en ?? "",
    title_km: promotion?.title_km ?? "",
    title_zh: promotion?.title_zh ?? "",
    body_en: promotion?.body_en ?? "",
    body_km: promotion?.body_km ?? "",
    body_zh: promotion?.body_zh ?? "",
    image_url: promotion?.image_url ?? "",
    cta_label_en: promotion?.cta_label_en ?? "",
    cta_label_km: promotion?.cta_label_km ?? "",
    cta_label_zh: promotion?.cta_label_zh ?? "",
    cta_url: promotion?.cta_url ?? "/books",
    kind: promotion?.coupon_id ? "coupon" : promotion?.offer_id ? "offer" : "announcement",
    coupon_id: promotion?.coupon_id ? String(promotion.coupon_id) : "",
    offer_id: promotion?.offer_id ? String(promotion.offer_id) : "",
    starts_at: toLocalInput(promotion?.starts_at ?? null),
    ends_at: toLocalInput(promotion?.ends_at ?? null),
    is_active: promotion?.is_active ?? false, // new promotions start hidden: switch them on from the list once checked
  });
  const [couponSearch, setCouponSearch] = useState("");
  const [selectedCode, setSelectedCode] = useState(promotion?.coupon_code ?? "");
  const offers = useQuery({ ...opsQueries.offers({ per_page: 100 }), enabled: v.kind === "offer" });
  const coupons = useQuery({
    ...opsQueries.coupons({ public_only: 1, q: couponSearch.trim(), per_page: 100 }),
    enabled: v.kind === "coupon",
  });
  const [errors, setErrors] = useState<Errors>({});
  const set = (patch: Partial<Values>) => setV((cur) => ({ ...cur, ...patch }));

  const save = useMutation({
    mutationFn: (input: PromotionInput) => (promotion ? promotionsApi.update(promotion.id, input) : promotionsApi.create(input)),
    onSuccess: (saved) => {
      onSaved();
      toast.success(promotion ? `${saved.title_en} saved` : `${saved.title_en} created (hidden until you switch it on)`);
      onClose();
    },
    onError: (err) => {
      const apiError = ApiError.from(err);
      const next: Errors = {};
      for (const field of FIELDS) {
        const message = apiError.field(field);
        if (message) next[field] = message;
      }
      if (!Object.keys(next).length) next.form = apiError.message;
      setErrors(next);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const e: Errors = {};
    if (!v.title_en.trim()) e.title_en = "Write the title shoppers will read.";
    if (!/^\/(?!\/)\S*$/.test(v.cta_url.trim())) e.cta_url = "Use a page of the shop, starting with /, like /books or /series/3.";
    if (v.starts_at && v.ends_at && v.ends_at <= v.starts_at) e.ends_at = "The end must be after the start.";
    if (v.kind === "coupon" && !v.coupon_id) e.coupon_id = "Choose a public coupon.";
    if (v.kind === "offer" && !v.offer_id) e.offer_id = "Choose an automatic offer.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const orNull = (value: string) => value.trim() || null;
    save.mutate({
      title_en: v.title_en.trim(),
      title_km: orNull(v.title_km),
      title_zh: orNull(v.title_zh),
      body_en: orNull(v.body_en),
      body_km: orNull(v.body_km),
      body_zh: orNull(v.body_zh),
      image_url: orNull(v.image_url),
      cta_label_en: orNull(v.cta_label_en),
      cta_label_km: orNull(v.cta_label_km),
      cta_label_zh: orNull(v.cta_label_zh),
      cta_url: v.cta_url.trim(),
      offer_id: v.kind === "offer" ? Number(v.offer_id) : null,
      coupon_id: v.kind === "coupon" ? Number(v.coupon_id) : null,
      starts_at: v.starts_at ? new Date(v.starts_at).toISOString() : null,
      ends_at: v.ends_at ? new Date(v.ends_at).toISOString() : null,
      ...(promotion ? {} : { is_active: false }),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent size="lg">
        <form onSubmit={submit} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{promotion ? `Edit ${promotion.title_en}` : "New promotion"}</DialogTitle>
            <DialogDescription>
              Choose what the popup announces, upload your banner, and set its schedule. Manage the discount in Coupons or Offers.
            </DialogDescription>
          </DialogHeader>
          {errors.form ? <FormAlert title={errors.form} /> : null}
          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2"><legend>Message</legend>
            <TextField label="Title (English)" value={v.title_en} onChange={(e) => set({ title_en: e.target.value })} error={errors.title_en} maxLength={120} />
            <TextField label="Title (Khmer)" optional hint="Empty: the English title shows in Khmer too." value={v.title_km} onChange={(e) => set({ title_km: e.target.value })} error={errors.title_km} maxLength={120} />
            <TextField label="Title (Chinese)" optional lang="zh-CN" hint="Empty: the English title shows in Chinese too." value={v.title_zh} onChange={(e) => set({ title_zh: e.target.value })} error={errors.title_zh} maxLength={120} />
            <TextAreaField label="Text (English)" optional rows={3} value={v.body_en} onChange={(e) => set({ body_en: e.target.value })} error={errors.body_en} maxLength={500} />
            <TextAreaField label="Text (Khmer)" optional rows={3} value={v.body_km} onChange={(e) => set({ body_km: e.target.value })} error={errors.body_km} maxLength={500} />
            <TextAreaField label="Text (Chinese)" optional lang="zh-CN" rows={3} value={v.body_zh} onChange={(e) => set({ body_zh: e.target.value })} error={errors.body_zh} maxLength={500} />
          </fieldset>
          <ImageUploadField label="Picture" optional hint="The picture becomes the popup banner. Recommended size: 1200 × 640 px. JPEG, PNG or WebP up to 5 MB." value={v.image_url} onChange={(url) => set({ image_url: url })} error={errors.image_url} />
          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2"><legend>Destination & schedule</legend>
            <SelectField label="Promotion type" value={v.kind} onChange={(e) => set({ kind: e.target.value as Values["kind"] })}>
              <option value="announcement">Announcement</option>
              <option value="coupon">Coupon</option>
              <option value="offer">Automatic offer</option>
            </SelectField>
            {v.kind === "coupon" ? <div className="grid gap-3">
              <TextField label="Find a coupon by code" value={couponSearch} maxLength={50} onChange={(e) => setCouponSearch(e.target.value)} />
              <SelectField label="Coupon to announce" value={v.coupon_id} error={errors.coupon_id} hint="Create the coupon in Coupons first. Shoppers can copy its code from the popup."
                onChange={(e) => {
                  const id = e.target.value;
                  set({ coupon_id: id });
                  setSelectedCode(coupons.data?.data.find((coupon) => String(coupon.id) === id)?.code ?? "");
                }}>
                <option value="">{coupons.isError ? "Coupons could not be loaded" : coupons.isPending ? "Loading coupons…" : "Select a coupon"}</option>
                {v.coupon_id && !coupons.data?.data.some((coupon) => String(coupon.id) === v.coupon_id)
                  ? <option value={v.coupon_id}>{selectedCode}</option> : null}
                {(coupons.data?.data ?? []).map((coupon) => <option key={coupon.id} value={coupon.id}>{coupon.code}{coupon.is_active ? "" : " (disabled)"}</option>)}
              </SelectField>
            </div> : null}
            {v.kind === "offer" ? <SelectField label="Offer to announce" value={v.offer_id} onChange={(e) => set({ offer_id: e.target.value })} error={errors.offer_id} hint="The pop-up shows its percent and free delivery while the offer is on.">
              <option value="">Select an offer</option>
              {v.offer_id && !offers.data?.data.some((offer) => String(offer.id) === v.offer_id) ? <option value={v.offer_id}>{promotion?.offer_name ?? "Linked offer"}</option> : null}
              {(offers.data?.data ?? []).filter((o) => o.type !== "gift").map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </SelectField> : null}
            <TextField label="Button opens" hint="A page of the shop, like /books or /series/3." value={v.cta_url} onChange={(e) => set({ cta_url: e.target.value })} error={errors.cta_url} maxLength={255} />
            <TextField label="Button text (English)" optional hint="Empty: “Shop now”." value={v.cta_label_en} onChange={(e) => set({ cta_label_en: e.target.value })} error={errors.cta_label_en} maxLength={40} />
            <TextField label="Button text (Khmer)" optional value={v.cta_label_km} onChange={(e) => set({ cta_label_km: e.target.value })} error={errors.cta_label_km} maxLength={40} />
            <TextField label="Button text (Chinese)" optional lang="zh-CN" value={v.cta_label_zh} onChange={(e) => set({ cta_label_zh: e.target.value })} error={errors.cta_label_zh} maxLength={40} />
            <TextField label="Starts" optional type="datetime-local" value={v.starts_at} onChange={(e) => set({ starts_at: e.target.value })} error={errors.starts_at} />
            <TextField label="Ends" optional type="datetime-local" hint="The pop-up counts down to this time." value={v.ends_at} onChange={(e) => set({ ends_at: e.target.value })} error={errors.ends_at} />
          </fieldset>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={save.isPending}>Cancel</Button>
            </DialogClose>
            <Button type="submit" loading={save.isPending}>{promotion ? "Save promotion" : "Create promotion"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
