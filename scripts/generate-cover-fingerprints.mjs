import { rm, writeFile } from "node:fs/promises";

/*
 * Before the website build: makes public/snap-covers.bin, which photo search compares a shopper's photo with. Runs on
 * Vercel, or anywhere with SNAP_COVERS=1. A problem here never stops the build: photo search just stays off.
 */
const target = new URL("../public/snap-covers.bin", import.meta.url);

try {
  await rm(target, { force: true });
  const { VERCEL, SNAP_COVERS, VITE_API_BASE_URL: apiUrl, VITE_SITE_URL: siteUrl } = process.env;
  if ((VERCEL === "1" || SNAP_COVERS === "1") && apiUrl) {
    // Loaded here, so that an old Node version or a missing package is only a warning.
    const { buildCoverFile } = await import("../src/features/snap/coverFingerprints.ts");
    const previousUrl = siteUrl ? `${siteUrl.replace(/\/$/, "")}/snap-covers.bin` : null;
    const see = await import("../src/features/snap/nodeVision.ts").then((m) => m.loadNodeVision()).catch((error) => {
      console.warn(`The vision model did not start, so photo search has no "similar covers". (${error.message})`);
    });
    const { bytes, made, reused, skipped } = await buildCoverFile({ apiUrl, previousUrl, see });
    if (made + reused === 0) throw new Error("no usable covers");
    await writeFile(target, bytes);
    console.log(`Cover fingerprints: ${made} made, ${reused} reused, ${skipped.length} skipped, ${Math.round(bytes.length / 1024)} KB.`);
    for (const { id, reason } of skipped) console.log(`  Photo search can't find book ${id}: ${reason}`);
  }
} catch (error) {
  console.warn(`Cover fingerprints unavailable. Photo search stays off. (${error instanceof Error ? error.message : error})`);
}
