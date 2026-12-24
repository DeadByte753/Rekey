// Helpers for the lab pages. The labs share an origin with the real site, so
// `html` escapes every interpolated value unless it is itself made by `html`.

class Html {
  readonly text: string;
  constructor(text: string) {
    this.text = text;
  }
}

export type { Html };

type Value = string | number | Html | Html[];

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function render(value: Value): string {
  if (Array.isArray(value)) return value.map(render).join("");
  if (value instanceof Html) return value.text;
  return String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

export function html(strings: TemplateStringsArray, ...values: Value[]): Html {
  return new Html(strings.reduce((out, s, i) => out + render(values[i - 1]) + s));
}

const CSS = `
*{box-sizing:border-box}
:root{color-scheme:light}
body{margin:0;background:#f4f3ef;color:#23262b;font:16px/1.55 system-ui,sans-serif}
header{background:var(--accent);color:#fff;padding:.9rem 1.25rem;font-weight:600}
main{max-width:42rem;margin:2rem auto;padding:0 1.25rem}
h1{font-size:1.5rem;line-height:1.25;margin:0 0 1rem}
h2{font-size:1.1rem;margin:1.75rem 0 .5rem}
.card{background:#fff;border:1px solid #d9d7d0;border-radius:6px;padding:1.25rem;margin:1.25rem 0}
.note{border-left:4px solid var(--accent)}
label{display:block;font-weight:600;margin:0 0 .3rem}
input{width:100%;font:inherit;padding:.55rem .65rem;margin:0 0 1rem;border:1px solid #777c85;border-radius:4px;background:#fff;color:inherit}
button{font:inherit;font-weight:600;padding:.55rem 1.1rem;border:0;border-radius:4px;background:var(--accent);color:#fff;cursor:pointer}
:focus-visible{outline:3px solid #e0a100;outline-offset:2px}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:.45rem .5rem .45rem 0;border-bottom:1px solid #e6e4de;vertical-align:top;overflow-wrap:anywhere}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#23262b;color:#f4f3ef;padding:.9rem;border-radius:4px;font:14px/1.5 ui-monospace,Consolas,monospace}
code{font-family:ui-monospace,Consolas,monospace;overflow-wrap:anywhere}
`;

export const HTML_HEADERS: Readonly<Record<string, string>> = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
};

export type Site = { name: string; accent: string };

export function page(
  site: Site,
  title: string,
  body: Html,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  const doc = html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} - ${site.name}</title>
<style>:root{--accent:${site.accent}}${new Html(CSS)}</style>
</head>
<body>
<header>${site.name}</header>
<main>
<h1>${title}</h1>
${body}
</main>
</body>
</html>
`;
  return new Response(doc.text, {
    status: init.status ?? 200,
    headers: { ...HTML_HEADERS, ...init.headers },
  });
}

export function download(body: string | Uint8Array<ArrayBuffer>, name: string, type: string): Response {
  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** For labs that only answer GET. */
export function rejectPost(req: Request): Response | undefined {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  return new Response("Method not allowed", {
    status: 405,
    headers: { Allow: "GET", "Cache-Control": "no-store" },
  });
}

const MAX_BODY = 4096;

/** Reads a submitted form, or returns the error response to send instead. */
export async function readForm(req: Request): Promise<URLSearchParams | Response> {
  const length = req.headers.get("content-length");
  const refuse = (status: number, text: string) =>
    new Response(text, { status, headers: { "Cache-Control": "no-store" } });
  if (length === null || !/^\d+$/.test(length)) return refuse(411, "Length required");
  if (Number(length) > MAX_BODY) return refuse(413, "Form too large");
  return new URLSearchParams(await req.text());
}
