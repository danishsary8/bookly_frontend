import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FromWorker } from "./snap.worker";

type Fake = { postMessage: ReturnType<typeof vi.fn>; terminate: () => void; onmessage: (e: { data: FromWorker }) => void; onerror: () => void };
let workers: Fake[];
let client: typeof import("./snapClient");
const none = { kind: "none" as const, books: [] };
const dracula = { id: 4, title: "Dracula", cover: "", inSeries: false };

beforeEach(async () => {
  workers = [];
  vi.useFakeTimers();
  vi.stubGlobal("Worker", class { postMessage = vi.fn(); terminate = vi.fn(); constructor() { workers.push(this as unknown as Fake); } });
  vi.stubGlobal("Image", class { naturalWidth = 1800; naturalHeight = 900; src = ""; decode = async () => {}; });
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() }));
  const getImageData = (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn(), getImageData } as never);
  vi.resetModules();
  client = await import("./snapClient");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function start() {
  const answer = client.snap(new File(["x"], "a.jpg"));
  answer.catch(() => {});
  await vi.advanceTimersByTimeAsync(0);
  const worker = workers.at(-1)!;
  return { answer, worker, id: worker.postMessage.mock.calls.at(-1)![0].id as number };
}

it("shrinks the photo to 900 on its long side", async () => {
  const { worker } = await start();
  expect(worker.postMessage.mock.calls[0][0].photo).toMatchObject({ width: 900, height: 450 });
});

it("passes on similar covers", async () => {
  const { answer, worker, id } = await start();
  worker.onmessage({ data: { id, step: "similar", result: none, ms: 700 } });
  worker.onmessage({ data: { id, result: none, similar: [dracula], suggestions: "shown", ms: 2100 } });
  await expect(answer).resolves.toEqual({ result: none, similar: [dracula], suggestions: "shown", ms: 2100 });
});

it("does not wait for similar covers longer than 15 seconds", async () => {
  const { answer, worker, id } = await start();
  worker.onmessage({ data: { id, step: "similar", result: none, ms: 700 } });
  await vi.advanceTimersByTimeAsync(15_000);
  await expect(answer).resolves.toEqual({ result: none, similar: [], suggestions: "timed out", ms: 700 });
  worker.onmessage({ data: { id, result: none, similar: [dracula], suggestions: "shown", ms: 20_000 } }); // too late: ignored
  await start();
  expect(workers).toHaveLength(2); // the stuck one is not used again
});

it("starts a new worker after a crash", async () => {
  const first = await start();
  first.worker.onerror();
  await expect(first.answer).rejects.toMatchObject({ reason: "failed" });
  await start();
  expect(workers).toHaveLength(2);
});

it("starts a new worker after the vision model failed, but not while another photo is waiting", async () => {
  const first = await start();
  const second = await start();
  first.worker.onmessage({ data: { id: first.id, result: none, similar: [], suggestions: "off", ms: 900 } });
  await expect(first.answer).resolves.toMatchObject({ suggestions: "off" });
  expect(first.worker.terminate).not.toHaveBeenCalled();
  second.worker.onmessage({ data: { id: second.id, result: none, similar: [], suggestions: "off", ms: 900 } });
  await start();
  expect(workers).toHaveLength(2);
});
