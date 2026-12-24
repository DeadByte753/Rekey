import type { Challenge, ChallengeContext } from "../types.ts";
import { pick, type Seed } from "../derive.ts";
import { html, page, rejectPost } from "./html.ts";

const LIBRARY = { name: "Harbour Street Library", accent: "#1f5c57" };

export const viewSource: Challenge = {
  slug: "view-source",
  title: "Left in the source",
  category: "web",
  difficulty: "easy",
  points: 50,
  brief: [
    "A small library has a page with its opening hours. It looks finished, but the person who built it left a note for a colleague inside the page and forgot to remove it.",
    "Your browser received that note along with everything else, it just does not draw it on the screen. Find the note and copy the flag from it.",
  ],
  hint: "Every browser can show the HTML a page was built from. Right-click the page and choose View page source, or press Ctrl+U, then look for text between <!-- and -->.",
  lesson:
    "Everything a server sends can be read by the person who receives it, including comments and hidden fields. Developers should keep secrets on the server and strip comments from pages before they are published.",
  lab: {
    label: "Open the library page",
    handle: (req, { flag }) =>
      rejectPost(req) ??
      page(
        LIBRARY,
        "Opening hours",
        html`<p>We are on the corner by the old ferry steps. Everyone is welcome, and you do not need a card to read here.</p>
<table class="card">
<tr><th scope="row">Monday to Thursday</th><td>09:00 to 18:00</td></tr>
<tr><th scope="row">Friday</th><td>09:00 to 16:00</td></tr>
<tr><th scope="row">Saturday</th><td>10:00 to 14:00</td></tr>
<tr><th scope="row">Sunday</th><td>Closed</td></tr>
</table>
<!-- Note for Jo: the staff page is not ready. Until then use ${flag} and delete this comment before we go live. -->
<h2>Returning books</h2>
<p>Use the box beside the door when we are closed. It is emptied every morning.</p>`,
      ),
  },
};

const CLUB = { name: "Alder Lane Rowing Club", accent: "#23458a" };
const ROLE_COOKIE = "rekey_lab_role";
const encodeRole = (role: string) =>
  Buffer.from(JSON.stringify({ role })).toString("base64");

/** The role in the visitor's cookie, or undefined if it is missing or unreadable. */
function readRole(req: Request): string | undefined {
  const roles: string[] = [];
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0 || part.slice(0, eq).trim() !== ROLE_COOKIE) continue;
    try {
      const value = decodeURIComponent(part.slice(eq + 1).trim());
      const data: unknown = JSON.parse(Buffer.from(value, "base64").toString());
      if (data && typeof data === "object" && "role" in data && typeof data.role === "string") {
        roles.push(data.role);
      }
    } catch {
      // Players will send broken values while they experiment.
    }
  }
  // Adding a cookie by hand can leave two with the same name.
  return roles.includes("staff") ? "staff" : roles[0];
}

export const cookieJar: Challenge = {
  slug: "cookie-jar",
  title: "Staff only",
  category: "web",
  difficulty: "easy",
  points: 100,
  brief: [
    "A rowing club has a noticeboard that shows more to staff than to visitors. The site remembers which one you are by storing a cookie in your browser, and it believes whatever that cookie says.",
    "Look at the cookie the page gives you, work out what it means, and change it so that the page treats you as staff.",
  ],
  hint: "Open your browser's developer tools and find cookies under Application or Storage. The value of rekey_lab_role is base64. Decode it, change one word, encode it again, save it and reload the page.",
  lesson:
    "The site trusted a value that lives on the visitor's computer, where the visitor can edit it. Developers should keep roles on the server and look them up from a random session ID, or sign the cookie so that any change is detected.",
  lab: {
    label: "Open the noticeboard",
    handle: (req, { flag }) => {
      const rejected = rejectPost(req);
      if (rejected) return rejected;

      const role = readRole(req);
      if (role === "staff") {
        return page(
          CLUB,
          "Noticeboard",
          html`<p>You are signed in as: <strong>staff</strong></p>
<div class="card note"><h2>Staff notice</h2><p>The boathouse code this week is <code>${flag}</code></p></div>`,
        );
      }
      return page(
        CLUB,
        "Noticeboard",
        html`<p>You are viewing this page as: <strong>${(role ?? "visitor").slice(0, 40)}</strong></p>
<div class="card"><h2>For everyone</h2><p>Saturday practice starts at 08:00. Please bring a warm layer and a towel.</p></div>
<div class="card note"><h2>Staff notice</h2><p>This notice is only shown to staff.</p></div>`,
        // Deliberately readable and editable: no HttpOnly, no signature.
        role === undefined
          ? { headers: { "Set-Cookie": `${ROLE_COOKIE}=${encodeRole("visitor")}; Path=/lab/cookie-jar; SameSite=Lax` } }
          : {},
      );
    },
  },
};

const CAFE = { name: "Copper Kettle Café", accent: "#8a3a1c" };
const ITEMS = ["Flat white", "Pot of tea", "Cheese scone", "Tomato soup", "Lemon cake", "Oat biscuit", "Bean stew", "Hot chocolate"];
const CUSTOMERS = ["R. Okafor", "M. Lindqvist", "S. Haddad", "J. Petrov", "A. Moreau", "T. Nakagawa", "L. Costa", "D. Whelan"];
const NOTES = ["Paid by card", "Paid in cash", "Takeaway", "Table by the window", "Loyalty stamp added", "No receipt needed"];
const RECEIPT_RANGE = 60; // how far from the player's own number receipts exist

function receiptNumbers(seed: Seed) {
  const own = 2000 + pick(seed, "own", 7000);
  const offset = 3 + pick(seed, "offset", 17);
  return { own, target: pick(seed, "direction", 2) ? own + offset : own - offset };
}

function showReceipt(id: number, { seed, flag }: ChallengeContext): Response {
  const { own, target } = receiptNumbers(seed);
  const choose = (label: string, list: string[]) => list[pick(seed, `${id}:${label}`, list.length)];
  const first = pick(seed, `${id}:item`, ITEMS.length);
  const lines = [0, 1].map((i) => ({
    item: ITEMS[(first + i * 3) % ITEMS.length],
    pence: 180 + 10 * pick(seed, `${id}:price:${i}`, 45),
  }));
  const money = (pence: number) => (pence / 100).toFixed(2);
  const note = id === target ? `Account note, private: ${flag}` : choose("note", NOTES);

  return page(
    CAFE,
    `Receipt ${id}`,
    html`${id === own ? html`<p>Thank you for your visit. Here is your receipt.</p>` : ""}
<div class="card"><table>
<tr><th scope="row">Customer</th><td>${id === own ? "You" : choose("customer", CUSTOMERS)}</td></tr>
${lines.map((l) => html`<tr><th scope="row">${l.item}</th><td>${money(l.pence)}</td></tr>
`)}<tr><th scope="row">Total</th><td>${money(lines[0].pence + lines[1].pence)}</td></tr>
<tr><th scope="row">Note</th><td>${note}</td></tr>
</table></div>`,
  );
}

export const receipts: Challenge = {
  slug: "receipts",
  title: "Someone else's receipt",
  category: "web",
  difficulty: "medium",
  points: 150,
  brief: [
    "A café puts every receipt on its website. The link opens yours. The site checks that you are signed in, but it never checks that the receipt you ask for belongs to you.",
    "One other customer's receipt, numbered close to your own, has a private note containing the flag. Find it.",
  ],
  hint: "Watch the address bar when your receipt opens. Part of the address decides which receipt you get. The one you want is no more than 20 numbers away, and it could be in either direction.",
  lesson:
    "The server used the number in the address without asking whether you were allowed to see that record. This is called an insecure direct object reference, or IDOR. Developers should check ownership on the server for every request, because harder-to-guess IDs alone are not a permission check.",
  lab: {
    label: "Open your receipt",
    handle: (req, ctx) => {
      const rejected = rejectPost(req);
      if (rejected) return rejected;

      const id = new URL(req.url).searchParams.get("id");
      const { own } = receiptNumbers(ctx.seed);
      if (id === null) {
        return new Response(null, {
          status: 303,
          headers: { Location: `/lab/receipts?id=${own}`, "Cache-Control": "no-store" },
        });
      }
      if (/^\d{1,6}$/.test(id) && Math.abs(Number(id) - own) <= RECEIPT_RANGE) {
        return showReceipt(Number(id), ctx);
      }
      return page(
        CAFE,
        "Receipt not found",
        html`<p>We have no receipt numbered <code>${id.slice(0, 40)}</code>.</p>
<p><a href="/lab/receipts">Back to your receipt</a></p>`,
        { status: 404 },
      );
    },
  },
};
