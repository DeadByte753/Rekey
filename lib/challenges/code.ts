import { createHash, timingSafeEqual } from "node:crypto";
import type { Challenge, ChallengeContext } from "../types.ts";
import { pick } from "../derive.ts";
import { html, page, readForm, type Html } from "./html.ts";

const SITE = { name: "Tidewater Tools", accent: "#6b3f1d" };
const NAMES = ["ines", "tomas", "priya", "oskar", "leila", "marek"];
const WEEK_SECONDS = 7 * 86_400;

const sha256 = (text: string) => createHash("sha256").update(text);

function resetRequest({ seed }: ChallengeContext) {
  const email = `${NAMES[pick(seed, "name", NAMES.length)]}.admin@example.com`;
  // Some moment in the seven days before this week began, so never the future.
  const seconds = Date.parse(seed.week) / 1000 - WEEK_SECONDS + pick(seed, "time", WEEK_SECONDS);
  return { email, seconds, token: sha256(`${email}:${seconds}`).digest("hex") };
}

function form(message?: Html): Html {
  return html`${message ?? ""}
<p>Paste the token from your password reset email to continue.</p>
<form class="card" method="post" action="/lab/reset-token">
<label for="token">Reset token</label>
<input id="token" name="token" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="128" required>
<button>Continue</button>
</form>`;
}

export const resetToken: Challenge = {
  slug: "reset-token",
  title: "Predictable reset",
  category: "code",
  difficulty: "hard",
  points: 300,
  brief: [
    "Tidewater Tools emails a secret token to anyone who asks to reset their password. You have found the code that makes the token, and one line from the server log showing when an administrator asked for a reset.",
    "You cannot read the administrator's email, but you may not need to. Read the code, work out the token yourself, and enter it on the reset page to get the flag.",
  ],
  hint: "Nothing in the token is random. Convert the log time to Unix seconds, remembering that the Z means UTC, then hash the exact text the code builds. If you use a terminal, make sure no newline is added to the end (printf is safer than echo).",
  lesson:
    "The token was a hash, but everything that went into it could be known or guessed, so anyone could calculate it. Developers should make reset tokens from a secure random generator, for example crypto.randomBytes(32), store only a hash of them, and let them expire quickly and work once.",
  material: (ctx) => {
    const { email, seconds } = resetRequest(ctx);
    const time = new Date(seconds * 1000).toISOString().replace(".000Z", "Z");
    return `// reset.js
import { createHash } from "node:crypto";

export function createResetToken(email) {
  const seconds = Math.floor(Date.now() / 1000); // Unix time
  return createHash("sha256")
    .update(email + ":" + seconds)
    .digest("hex");
}

// server.log
${time} INFO password reset requested, token created, email=${email}`;
  },
  lab: {
    label: "Open the reset page",
    handle: async (req, ctx) => {
      if (req.method !== "POST") return page(SITE, "Reset your password", form());
      const body = await readForm(req);
      if (body instanceof Response) return body;

      const given = (body.get("token") ?? "").trim().toLowerCase();
      // Hashing both sides gives equal lengths, which timingSafeEqual needs.
      const correct = timingSafeEqual(
        sha256(given).digest(),
        sha256(resetRequest(ctx).token).digest(),
      );
      if (!correct) {
        return page(
          SITE,
          "Reset your password",
          form(html`<p class="card note" role="alert">That token is not valid: <code>${given.slice(0, 128)}</code></p>`),
          { status: 403 },
        );
      }
      return page(
        SITE,
        "Token accepted",
        html`<p>You are now resetting the administrator's password.</p>
<p class="card note">Recovery note on this account: <code>${ctx.flag}</code></p>`,
      );
    },
  },
};
