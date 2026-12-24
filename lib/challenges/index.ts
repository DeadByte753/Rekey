import type { Challenge, ChallengeSummary } from "../types.ts";
import { cookieJar, receipts, viewSource } from "./web.ts";
import { sqlLogin } from "./sql-login.ts";
import { caesar, layers, xor } from "./crypto.ts";
import { accessLog, pixels } from "./forensics.ts";
import { resetToken } from "./code.ts";

/** In display order. */
export const challenges: Challenge[] = [
  viewSource,
  caesar,
  cookieJar,
  layers,
  receipts,
  accessLog,
  sqlLogin,
  xor,
  pixels,
  resetToken,
];

export function getChallenge(slug: string): Challenge | undefined {
  return challenges.find((c) => c.slug === slug);
}

export function summarize(c: Challenge): ChallengeSummary {
  const { slug, title, category, difficulty, points } = c;
  return { slug, title, category, difficulty, points };
}
