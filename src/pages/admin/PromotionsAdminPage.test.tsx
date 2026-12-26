import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { promotionsApi, type StaffPromotion } from "@/api/endpoints/promotions";
import { opsApi } from "@/api/endpoints/staffOps";
import { clearSession, setSession } from "@/api/session";
import { renderWithProviders } from "@/test/render";
import PromotionsAdminPage from "./PromotionsAdminPage";

afterEach(() => {
  clearSession("staff");
  vi.restoreAllMocks();
});

it("links a public coupon and clears it when switching to an announcement", async () => {
  setSession("staff", {
    token: "staff-test",
    expiresAt: null,
    user: { id: 1, name: "Admin", email: "staff@example.test", role: "admin", two_factor_enabled: true },
  });
  vi.spyOn(promotionsApi, "staffList").mockResolvedValue({ data: [] } as never);
  const coupons = vi.spyOn(opsApi, "coupons").mockResolvedValue({
    data: [{ id: 27, code: "NEWYEAR27", is_active: true }],
  } as never);
  const create = vi.spyOn(promotionsApi, "create").mockImplementation(async input => ({
    title_en: input.title_en,
  }) as StaffPromotion);
  const user = userEvent.setup();
  renderWithProviders(<PromotionsAdminPage />);
  await user.click(await screen.findByRole("button", { name: "New promotion" }));
  await user.type(screen.getByLabelText("Title (English)"), "New Year 2027");
  await user.selectOptions(screen.getByLabelText("Promotion type"), "coupon");
  await screen.findByRole("option", { name: "NEWYEAR27" });
  await user.selectOptions(screen.getByLabelText("Coupon to announce"), "27");
  expect(coupons).toHaveBeenCalledWith(expect.objectContaining({ public_only: 1 }));
  expect(screen.queryByLabelText("Offer to announce")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Create promotion" }));
  await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ coupon_id: 27, offer_id: null })));

  await user.click(await screen.findByRole("button", { name: "New promotion" }));
  await user.type(screen.getByLabelText("Title (English)"), "Another event");
  await user.selectOptions(screen.getByLabelText("Promotion type"), "coupon");
  await screen.findByRole("option", { name: "NEWYEAR27" });
  await user.selectOptions(screen.getByLabelText("Coupon to announce"), "27");
  await user.selectOptions(screen.getByLabelText("Promotion type"), "announcement");
  await user.click(screen.getByRole("button", { name: "Create promotion" }));
  await waitFor(() => expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ coupon_id: null, offer_id: null })));
});
