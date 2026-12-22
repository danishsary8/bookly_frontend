import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ImageUp } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { CoverBook } from "@/features/snap/matcher/match";
import { snap, SnapError, type SnapAnswer, type SnapStep } from "@/features/snap/snapClient";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { cn } from "@/lib/utils";

/*
 * Private page for the owner to try photo search with a phone (docs/SNAP_PHONE_TEST.md). Not linked from anywhere,
 * English only, and removed when the search button is released.
 */

const ERRORS: Record<SnapError["reason"], string> = {
  unavailable: "Photo search is not available right now.",
  unreadable: "We can't open this photo. Try a JPEG or PNG.",
  failed: "Something went wrong. Please try again.",
};
const HEADINGS = { best: "Is this your book?", close: "Which one is your book?", none: "We couldn't find this cover" };
const STEPS: Record<SnapStep, string> = { covers: "Getting covers…", looking: "Looking…", similar: "Looking for similar covers…" };
const VERDICTS = ["right", "wrong", "not found", "under similar"] as const;
const LABELS = { right: "Right", wrong: "Wrong", "not found": "Not found", "under similar": "Right one is under similar" };

type Row = { inShop: boolean; verdict: (typeof VERDICTS)[number]; answer: SnapAnswer };
type State = { step: string } | { error: string } | { answer: SnapAnswer; judged: boolean } | null;

function asText(rows: Row[]): string {
  const lines = rows.map(({ inShop, verdict, answer: { result, similar, suggestions, ms } }) =>
    [inShop ? "in shop" : "not in shop", verdict, result.kind, result.books[0]?.book.title ?? "", result.books[0]?.score ?? "", ms, suggestions, similar.map((b) => b.title).join(", ")].join("\t"));
  return ["expected\tanswer\tshown\ttitle\tscore\tms\tsuggestions\tsimilar", ...lines].join("\n");
}

function Tally({ rows, label, testId }: { rows: Row[]; label: string; testId: string }) {
  const count = (verdict: Row["verdict"]) => rows.filter((r) => r.verdict === verdict).length;
  return (
    <p data-testid={testId}>
      {label}: {VERDICTS.map((v) => `${count(v)} ${v}`).join(", ")}
    </p>
  );
}

/** Kept for this tab, because a phone may reload the page while the camera is open. Titles and scores, never the photo. */
const STORE = "snap-test-results";
function savedRows(): Row[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? "[]");
  } catch {
    return [];
  }
}
function saveRows(rows: Row[]) {
  try {
    if (rows.length > 0) sessionStorage.setItem(STORE, JSON.stringify(rows));
    else sessionStorage.removeItem(STORE);
  } catch {
    // Private mode or full: the results still work until the page is closed.
  }
}

function Books({ books }: { books: { book: CoverBook; score?: number }[] }) {
  if (books.length === 0) return null;
  return (
    <ul className="space-y-3">
      {books.map(({ book, score }) => (
        <li key={book.id} className="flex items-center gap-4 rounded-md border border-border bg-card p-3">
          <img src={book.cover} alt="" className="h-24 w-16 shrink-0 object-contain" />
          <div className="min-w-0">
            <p className="font-semibold">{book.title}</p>
            {score === undefined ? null : <p className="text-sm text-muted-foreground">Score {score}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function SnapTestPage() {
  useDocumentTitle("Photo search test", { noindex: true });
  const [state, setState] = useState<State>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [inShop, setInShop] = useState(true);
  const [rows, setRows] = useState<Row[]>(savedRows);
  const [copyNote, setCopyNote] = useState("");
  const latest = useRef(0);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => saveRows(rows), [rows]);
  useEffect(() => () => { latest.current = -1; }, []);

  async function look(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so the same photo can be chosen twice
    if (!file) return;
    const mine = ++latest.current;
    const show = (next: State) => { if (latest.current === mine) setState(next); };
    setPreview(URL.createObjectURL(file));
    show({ step: "Opening photo…" });
    try {
      show({ answer: await snap(file, (step) => show({ step: STEPS[step] })), judged: false });
    } catch (error) {
      show({ error: ERRORS[error instanceof SnapError ? error.reason : "failed"] });
    }
  }

  function judge(verdict: Row["verdict"]) {
    if (!state || !("answer" in state)) return;
    setRows([...rows, { inShop, verdict, answer: state.answer }]);
    setState({ ...state, judged: true });
    setCopyNote("");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(asText(rows));
      setCopyNote("Copied.");
    } catch {
      setCopyNote("Copying is blocked in this browser.");
    }
  }

  const answer = state && "answer" in state ? state.answer : null;
  return (
    <section className="container-shell py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="font-display text-2xl font-bold tracking-tight">Photo search test</h1>
        <fieldset className="space-y-2">
          <legend className="font-semibold">Before each photo</legend>
          {[true, false].map((value) => (
            <label key={String(value)} className="flex min-h-11 items-center gap-3">
              <input type="radio" name="in-shop" className="size-5" checked={inShop === value} onChange={() => setInShop(value)} />
              {value ? "This book is in the shop" : "This book is not in the shop"}
            </label>
          ))}
        </fieldset>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            <label className={cn(buttonVariants(), "cursor-pointer focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2")}>
              <Camera aria-hidden /> Take a photo
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={look} />
            </label>
            <label className={cn(buttonVariants({ variant: "outline" }), "cursor-pointer focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2")}>
              <ImageUp aria-hidden /> Choose a photo
              <input type="file" accept="image/*" className="sr-only" onChange={look} />
            </label>
          </div>
          <p className="text-sm text-muted-foreground">Your photo stays on your device.</p>
        </div>

        {preview ? <img src={preview} alt="Your photo" className="max-h-64 rounded-md border border-border" /> : null}
        <div role="status">
          {state && "step" in state ? state.step : null}
          {answer ? <span className="sr-only">{`Answer: ${HEADINGS[answer.result.kind]}`}</span> : null}
        </div>
        {state && "error" in state ? <p role="alert" className="font-semibold text-destructive">{state.error}</p> : null}

        {answer ? (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold">{HEADINGS[answer.result.kind]}</h2>
            <Books books={answer.result.books} />
            {answer.similar.length > 0 ? (
              <>
                <h3 className="font-semibold">These look similar</h3>
                <Books books={answer.similar.map((book) => ({ book }))} />
              </>
            ) : null}
            {answer.suggestions === "off" ? <p className="text-sm">The vision model could not run on this device.</p> : null}
            {answer.suggestions === "timed out" ? <p className="text-sm">The vision model took too long.</p> : null}
            <p className="text-sm text-muted-foreground">Took {(answer.ms / 1000).toFixed(1)} seconds.</p>
            {state && "judged" in state && !state.judged ? (
              <div className="flex flex-wrap gap-3">
                {VERDICTS.filter((v) => v !== "under similar" || answer.similar.length > 0).map((v) => <Button key={v} variant="outline" onClick={() => judge(v)}>{LABELS[v]}</Button>)}
              </div>
            ) : <p>Saved. Take the next photo.</p>}
          </div>
        ) : null}

        <div className="space-y-2 border-t border-border pt-6">
          <h2 className="font-semibold">Results so far</h2>
          <Tally rows={rows.filter((r) => r.inShop)} label="In the shop" testId="tally-in" />
          <Tally rows={rows.filter((r) => !r.inShop)} label="Not in the shop" testId="tally-out" />
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" disabled={rows.length === 0} onClick={copy}>Copy results</Button>
            <Button variant="outline" disabled={rows.length === 0} onClick={() => setRows([])}>Clear results</Button>
          </div>
          {rows.length > 0 ? (
            <label className="block text-sm">
              Results as text
              <textarea readOnly rows={5} value={asText(rows)} className="mt-1 w-full rounded-md border border-border bg-card p-2 font-mono text-xs" />
            </label>
          ) : null}
          <p role="status" className="text-sm text-muted-foreground">{copyNote}</p>
        </div>
      </div>
    </section>
  );
}
