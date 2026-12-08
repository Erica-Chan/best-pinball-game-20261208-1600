// Seeded random number generator (mulberry32) so screenshot scenes and
// nudge jitter are reproducible from a ?seed= value instead of Math.random.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a seeded rng.
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Read ?seed=N from the page URL; fall back to 1 when absent or invalid.
export function seedFromUrl() {
  const raw = new URLSearchParams(window.location.search).get('seed');
  const n = raw === null ? NaN : parseInt(raw, 10);
  return Number.isFinite(n) ? n : 1;
}
