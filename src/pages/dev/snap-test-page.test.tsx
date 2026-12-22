import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { snap, SnapError, type SnapAnswer } from "@/features/snap/snapClient";
import type { SnapResult } from "@/features/snap/matcher/match";
import SnapTestPage from "./SnapTestPage";

vi.mock("@/features/snap/snapClient", async () => {
  class SnapError extends Error {
    reason: string;
    constructor(reason: string) {
      super(reason);
      this.reason = reason;
    }
  }
  return { snap: vi.fn(), SnapError };
});

const book = (id: number, title: string, score: number) =>
  ({ book: { id, title, cover: `https://covers.test/${id}.jpg`, inSeries: false }, score, elsewhere: 20 });
const found = (kind: SnapResult["kind"], ...books: SnapResult["books"]): SnapAnswer => ({ result: { kind, books }, similar: [], suggestions: "not needed", ms: 812 });
const photo = (name = "photo.jpg") => new File(["x"], name, { type: "image/jpeg" });
const choose = (file = photo()) => fireEvent.change(screen.getByLabelText("Choose a photo"), { target: { files: [file] } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("SnapTestPage", () => {
  const copied = vi.fn<(text: string) => Promise<void>>();
  beforeEach(() => {
    vi.mocked(snap).mockReset();
    sessionStorage.clear();
    copied.mockReset().mockResolvedValue();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:photo", revokeObjectURL: vi.fn() }));
    Object.defineProperty(navigator, "clipboard", { value: { writeText: copied }, configurable: true });
    render(<SnapTestPage />);
  });

  it("offers the camera and the photo library, and says the photo stays here", () => {
    expect(screen.getByLabelText("Take a photo")).toHaveAttribute("capture", "environment");
    expect(screen.getByLabelText("Choose a photo")).not.toHaveAttribute("capture");
    expect(screen.getByText("Your photo stays on your device.")).toBeInTheDocument();
  });

  it("asks about a clear match", async () => {
    vi.mocked(snap).mockResolvedValue(found("best", book(1, "Emma", 88)));
    choose();
    expect(await screen.findByRole("heading", { name: "Is this your book?" })).toBeInTheDocument();
    expect(screen.getByText("Emma")).toBeInTheDocument();
    expect(screen.getByText("Score 88")).toBeInTheDocument();
  });

  it("lists every close match", async () => {
    vi.mocked(snap).mockResolvedValue(found("close", book(1, "Naruto 1", 88), book(2, "Naruto 2", 70)));
    choose();
    expect(await screen.findByRole("heading", { name: "Which one is your book?" })).toBeInTheDocument();
    expect(screen.getByText("Naruto 1")).toBeInTheDocument();
    expect(screen.getByText("Naruto 2")).toBeInTheDocument();
  });

  it("says when no cover matches", async () => {
    vi.mocked(snap).mockResolvedValue(found("none"));
    choose();
    expect(await screen.findByRole("heading", { name: "We couldn't find this cover" })).toBeInTheDocument();
  });

  it("suggests covers that look similar, without calling them the shopper's book", async () => {
    vi.mocked(snap).mockResolvedValue({ ...found("none"), suggestions: "shown", similar: [book(4, "Dracula", 0).book, book(5, "Persuasion", 0).book] });
    choose();
    expect(await screen.findByRole("heading", { name: "We couldn't find this cover" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "These look similar" })).toBeInTheDocument();
    expect(screen.getByText("Dracula")).toBeInTheDocument();
    expect(screen.queryByText(/Score/)).not.toBeInTheDocument();
    press("Right one is under similar");
    expect(screen.getByTestId("tally-in")).toHaveTextContent("0 right, 0 wrong, 0 not found, 1 under similar");
  });

  it.each([
    ["off", "The vision model could not run on this device."],
    ["timed out", "The vision model took too long."],
  ] as const)("says when suggestions are %s", async (suggestions, message) => {
    vi.mocked(snap).mockResolvedValue({ ...found("none"), suggestions });
    choose();
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("keeps the results when the phone reloads the page, and shows them as text", async () => {
    vi.mocked(snap).mockResolvedValue(found("best", book(1, "Emma", 88)));
    choose();
    await screen.findByText("Emma");
    press("Right");
    cleanup();
    render(<SnapTestPage />);
    expect(screen.getByTestId("tally-in")).toHaveTextContent("1 right");
    expect((screen.getByLabelText("Results as text") as HTMLTextAreaElement).value).toContain("in shop\tright\tbest\tEmma");
    press("Clear results");
    expect(screen.getByTestId("tally-in")).toHaveTextContent("0 right");
    expect(sessionStorage).toHaveLength(0);
  });

  it.each([
    ["unavailable", "Photo search is not available right now."],
    ["unreadable", "We can't open this photo. Try a JPEG or PNG."],
    ["failed", "Something went wrong. Please try again."],
  ] as const)("explains a photo that failed: %s", async (reason, message) => {
    vi.mocked(snap).mockRejectedValue(new SnapError(reason));
    choose();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("shows only the newest photo's answer", async () => {
    let finishFirst!: (answer: ReturnType<typeof found>) => void;
    vi.mocked(snap)
      .mockReturnValueOnce(new Promise((done) => { finishFirst = done; }))
      .mockResolvedValueOnce(found("best", book(2, "Second", 50)));
    choose();
    choose(photo("second.jpg"));
    expect(await screen.findByText("Second")).toBeInTheDocument();
    finishFirst(found("best", book(1, "First", 90)));
    await Promise.resolve();
    expect(screen.queryByText("First")).not.toBeInTheDocument();
  });

  it("counts answers and copies them without the picture", async () => {
    vi.mocked(snap).mockResolvedValueOnce(found("best", book(1, "Emma", 88))).mockResolvedValueOnce(found("none"));
    choose();
    await screen.findByText("Emma");
    press("Right");
    expect(screen.queryByRole("button", { name: "Right" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("This book is not in the shop"));
    choose();
    await screen.findByRole("heading", { name: "We couldn't find this cover" });
    press("Not found");
    expect(screen.getByTestId("tally-in")).toHaveTextContent("1 right, 0 wrong, 0 not found, 0 under similar");
    expect(screen.getByTestId("tally-out")).toHaveTextContent("0 right, 0 wrong, 1 not found, 0 under similar");
    press("Copy results");
    await waitFor(() => expect(copied).toHaveBeenCalled());
    expect(copied.mock.calls[0][0].split("\n")).toEqual([
      "expected\tanswer\tshown\ttitle\tscore\tms\tsuggestions\tsimilar",
      "in shop\tright\tbest\tEmma\t88\t812\tnot needed\t",
      "not in shop\tnot found\tnone\t\t\t812\tnot needed\t",
    ]);
  });
});
