import type { Seed } from "./derive.ts";

export type Category = "web" | "crypto" | "forensics" | "code";
export type Difficulty = "easy" | "medium" | "hard";

/** What a challenge gets to work with. Never pass `flag` to a client component. */
export type ChallengeContext = { seed: Seed; flag: string };

export type Challenge = {
  slug: string;
  title: string;
  category: Category;
  difficulty: Difficulty;
  points: number;
  /** Paragraphs of plain text shown on the challenge page. */
  brief: string[];
  hint: string;
  /** Shown only after the player has solved it this week. */
  lesson: string;
  /** Ciphertext, source code etc. shown in a <pre> on the challenge page. */
  material?: (ctx: ChallengeContext) => string;
  /** Page or file served at /lab/<slug>. */
  lab?: {
    /** Link text, e.g. "Open the staff page" or "Download access.log". */
    label: string;
    handle: (req: Request, ctx: ChallengeContext) => Response | Promise<Response>;
  };
};

/** The parts of a challenge that are safe to send anywhere. */
export type ChallengeSummary = Pick<
  Challenge,
  "slug" | "title" | "category" | "difficulty" | "points"
>;

export type User = {
  id: string;
  username: string;
  /** Has confirmed an email address. Only then can flags be submitted. */
  verified: boolean;
  isAdmin: boolean;
};

export type FormState = { error?: string; done?: string; username?: string; email?: string };

export type Mail = { to: string; subject: string; text: string };

export type SubmitResult =
  | { status: "correct"; points: number }
  | { status: "already-solved" }
  | { status: "wrong" }
  | { status: "expired" } // it was last week's flag
  | { status: "rate-limited" };

export type LeaderboardRow = {
  rank: number;
  username: string;
  points: number;
  solved: string[]; // challenge slugs
  streak: number; // weeks in a row up to this one, at least 1
};

export type Streak = {
  /** Weeks in a row with at least one solve. */
  weeks: number;
  /** False while the streak still waits for this week's first solve. */
  thisWeek: boolean;
};
