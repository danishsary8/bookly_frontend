import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FromWorker } from "./snap.worker";

type Fake = { postMessage: ReturnType<typeof vi.fn>; terminate: () => void; onmessage: (e: { data: FromWorker }) => void; onerror: () => void };
const drawImage = vi.fn();
let workers: Fake[];
let client: typeof import("./snapClient");
const none = { kind: "none" as const, books: [] };
const dracula = { id: 4, title: "Dracula", cover: "", inSeries: false };

beforeEach(async () => {
  workers = [];
  vi.useFakeTimers();
  vi.stubGlobal("Worker", class { postMessage = vi.fn(); terminate = vi.fn(); constructor() { workers.push(this as unknown as Fake); } });
  vi.stubGlobal("Image", class { naturalWidth = 3000; naturalHeight = 1500; src = ""; decode = async () => {}; });
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() }));
  const getImageData = (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage, getImageData } as never);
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

it("shrinks the photo to 1500 on its long side", async () => {
  const { worker } = await start();
  expect(worker.postMessage.mock.calls[0][0].photo).toMatchObject({ width: 1500, height: 750 });
});

it("keeps more detail for the barcode when the photo has it", async () => {
  const { worker } = await start();
  expect(worker.postMessage.mock.calls[0][0].fine).toMatchObject({ width: 3000, height: 1500 });
  vi.stubGlobal("Image", class { naturalWidth = 1600; naturalHeight = 1200; src = ""; decode = async () => {}; });
  await start();
  expect(worker.postMessage.mock.lastCall![0].photo).toMatchObject({ width: 1500, height: 1125 });
  expect(worker.postMessage.mock.lastCall![0].fine).toBeUndefined();
});

it("takes only the chosen part, in full detail", async () => {
  await client.openPhoto(new File(["x"], "a.jpg"), { x: 0.5, y: 0.2, width: 0.25, height: 0.4 });
  expect(drawImage).toHaveBeenCalledTimes(1); // no finer copy: the part has only 750 pixels
  expect(drawImage.mock.lastCall!.slice(1)).toEqual([1500, 300, 750, 600, 0, 0, 750, 600]);
});

it("passes on an ISBN and similar covers", async () => {
  const first = await start();
  first.worker.onmessage({ data: { id: first.id, isbn: "9780785193999" } });
  await expect(first.answer).resolves.toEqual({ isbn: "9780785193999" });
  const second = await start();
  second.worker.onmessage({ data: { id: second.id, step: "similar", result: none } });
  second.worker.onmessage({ data: { id: second.id, result: none, similar: [dracula], titled: [] } });
  await expect(second.answer).resolves.toEqual({ result: none, similar: [dracula], titled: [] });
  expect(workers).toHaveLength(1);
});

it("does not wait for similar covers longer than 20 seconds", async () => {
  const { answer, worker, id } = await start();
  worker.onmessage({ data: { id, step: "similar", result: none } });
  await vi.advanceTimersByTimeAsync(20_000);
  await expect(answer).resolves.toEqual({ result: none, similar: [], titled: [] });
  worker.onmessage({ data: { id, result: none, similar: [dracula], titled: [] } }); // too late: ignored
  await start();
  expect(workers).toHaveLength(2); // the slow one is not used again
});

it("gives similar covers their full time after a slow title search", async () => {
  const { answer, worker, id } = await start();
  worker.onmessage({ data: { id, step: "title", result: none } });
  await vi.advanceTimersByTimeAsync(30_000);
  worker.onmessage({ data: { id, step: "similar", result: none } });
  await vi.advanceTimersByTimeAsync(15_000);
  worker.onmessage({ data: { id, result: none, similar: [dracula], titled: [] } });
  await expect(answer).resolves.toEqual({ result: none, similar: [dracula], titled: [] });

  const next = await start();
  next.worker.onmessage({ data: { id: next.id, step: "title", result: none } });
  await vi.advanceTimersByTimeAsync(35_000);
  await expect(next.answer).resolves.toEqual({ result: none, similar: [], titled: [] });
});

it("starts a new worker after a crash", async () => {
  const first = await start();
  first.worker.onerror();
  await expect(first.answer).rejects.toMatchObject({ reason: "failed" });
  await start();
  expect(workers).toHaveLength(2);
});

it("gets the covers before a photo is chosen, unless the shopper saves data", async () => {
  client.warmUp();
  expect(workers).toHaveLength(1);
  expect(workers[0].postMessage.mock.calls).toEqual([["covers"]]);
  await start();
  expect(workers).toHaveLength(1); // the photo goes to the same worker

  workers[0].onerror(); // a new worker has no covers yet
  client.warmUp();
  expect(workers[1].postMessage.mock.calls).toEqual([["covers"]]);

  vi.resetModules();
  client = await import("./snapClient");
  vi.stubGlobal("Worker", class { constructor() { throw new Error("refused"); } });
  expect(() => client.warmUp()).not.toThrow(); // the search itself will tell the shopper

  vi.stubGlobal("navigator", { connection: { saveData: true } });
  client.warmUp();
  expect(workers).toHaveLength(2);
});
