import { rm, writeFile } from "node:fs/promises";

const snapshot = new URL("../public/home-books.json", import.meta.url);
await rm(snapshot, { force: true });
if (process.env.VERCEL !== "1" || !process.env.VITE_API_BASE_URL) process.exit(0);

try {
  const url = new URL(process.env.VITE_API_BASE_URL.replace(/\/$/, "") + "/books");
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Expected a public HTTPS API");
  }
  url.search = new URLSearchParams({ sort: "best_selling", per_page: "12" }).toString();
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(75_000),
  });
  if (!response.ok) throw new Error("Catalogue request unsuccessful");
  const payload = await response.json();
  if (!Array.isArray(payload.data)) throw new Error("Expected a catalogue page");

  // Keep the static file limited to display metadata. Price and stock stay live.
  const books = payload.data.slice(0, 12).filter((book) =>
    Number.isSafeInteger(book?.id) && book.id > 0 &&
    typeof book.title === "string" && book.title.trim() &&
    typeof book.cover_image_url === "string" && book.cover_image_url.startsWith("https://"),
  ).map(({ id, title, cover_image_url }) => ({ id, title, cover_image_url }));

  if (!books.length) throw new Error("No books with covers");
  await writeFile(snapshot, JSON.stringify(books));
  console.log(`Prepared ${books.length} books for the homepage.`);
} catch {
  console.warn("Homepage book snapshot unavailable. The storefront will use the live catalogue.");
}
