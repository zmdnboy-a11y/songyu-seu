let vercelMetric = null;
let loaded = false;

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const mod = await import("@vercel/functions");
    if (typeof mod.metric === "function") {
      vercelMetric = mod.metric;
    }
  } catch {
    vercelMetric = null;
  }
}

void ensureLoaded();

/**
 * Safe wrapper around @vercel/functions metric().
 * Synchronous, non-throwing, and a no-op outside Vercel Functions or before package load.
 */
export function emitMetric(name, value, tags = undefined) {
  try {
    if (vercelMetric) {
      vercelMetric(name, value, tags);
    }
  } catch {
    // never disrupt application flow
  }
}
