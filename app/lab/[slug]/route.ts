import { getCurrentUser } from "../../../lib/auth.ts";
import { getChallenge } from "../../../lib/challenges/index.ts";
import { flagFor } from "../../../lib/derive.ts";
import { currentWeek } from "../../../lib/week.ts";

async function handle(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    // A relative Location stays correct behind a reverse proxy.
    return new Response(null, {
      status: 303,
      headers: { Location: "/login", "Cache-Control": "no-store" },
    });
  }

  const { slug } = await params;
  const lab = getChallenge(slug)?.lab;
  if (!lab) return new Response("Not found", { status: 404 });

  const seed = { userId: user.id, slug, week: currentWeek() };
  return lab.handle(req, { seed, flag: flagFor(seed) });
}

export { handle as GET, handle as POST };
