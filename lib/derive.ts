import { createHmac } from "node:crypto";

// Everything secret or random in a challenge is derived from FLAG_SECRET plus
// the player, the challenge and the week. So flags differ per player, change
// every Monday, and never need to be stored.
export type Seed = { userId: string; slug: string; week: string };

function digest(seed: Seed, label: string): Buffer {
  const secret = process.env.FLAG_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("FLAG_SECRET must be set to at least 32 characters");
  }
  return createHmac("sha256", secret)
    .update(JSON.stringify([label, seed.userId, seed.slug, seed.week]))
    .digest();
}

/** FLAG{16 lowercase hex characters} */
export function flagFor(seed: Seed): string {
  return `FLAG{${digest(seed, "flag").toString("hex").slice(0, 16)}}`;
}

/** Stable integer in [0, n) for this player, challenge, week and label. */
export function pick(seed: Seed, label: string, n: number): number {
  return digest(seed, `pick:${label}`).readUInt32BE(0) % n;
}

/** Stable pseudo-random bytes (max 32) for this player, challenge, week and label. */
export function bytes(seed: Seed, label: string, length: number): Buffer {
  return digest(seed, `bytes:${label}`).subarray(0, length);
}
