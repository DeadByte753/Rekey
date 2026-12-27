import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { categoryNames } from "../../../components/categoryNames.ts";
import { CopyButton } from "../../../components/CopyButton.tsx";
import { FlagForm } from "../../../components/FlagForm.tsx";
import { RingTile } from "../../../components/RingTile.tsx";
import { getCurrentUser } from "../../../lib/auth.ts";
import { challenges, getChallenge } from "../../../lib/challenges/index.ts";
import { flagFor } from "../../../lib/derive.ts";
import { getPlayerRank, getSolvedSlugs } from "../../../lib/game.ts";
import { currentWeek } from "../../../lib/week.ts";
import { submitFlagAction } from "../../actions.ts";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const challenge = getChallenge((await params).slug);
  return { title: challenge?.title ?? "Page not found" };
}

export default async function ChallengePage({ params }: Props) {
  const { slug } = await params;
  const challenge = getChallenge(slug);
  if (!challenge) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const week = currentWeek();
  const seed = { userId: user.id, slug, week };
  const material = challenge.material?.({ seed, flag: flagFor(seed) });
  const [solvedSlugs, standing] = await Promise.all([
    getSolvedSlugs(user.id),
    getPlayerRank(user.id, week),
  ]);
  const solved = solvedSlugs.includes(slug);

  // The next unsolved challenge after this one, wrapping round to the start.
  const position = challenges.indexOf(challenge);
  const next = [...challenges.slice(position + 1), ...challenges.slice(0, position)].find(
    (c) => !solvedSlugs.includes(c.slug),
  );

  return (
    <>
      <Link className="link-tall" href="/#challenges">
        Back to all challenges
      </Link>
      <div className="challenge-heading">
        <RingTile position={position} solved={solved} turn />
        <div>
          <h1>{challenge.title}</h1>
          <p className="muted">
            {categoryNames[challenge.category]}, {challenge.difficulty}, {challenge.points} points
          </p>
        </div>
      </div>

      <div className="challenge-layout">
        <div className="challenge-main">
          <div className="prose">
            {challenge.brief.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          {challenge.lab && (
            <p>
              <a
                className="button button-quiet"
                href={`/lab/${slug}`}
                target="_blank"
                rel="noopener"
              >
                {challenge.lab.label}
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </p>
          )}

          {material !== undefined && (
            <section aria-labelledby="material-heading">
              <div className="material-bar">
                <h2 id="material-heading">What you have</h2>
                <CopyButton targetId="material" />
              </div>
              <pre id="material" className="material" tabIndex={0} aria-labelledby="material-heading">
                {material}
              </pre>
            </section>
          )}

          <details className="hint">
            <summary>Show a hint</summary>
            <p className="prose">{challenge.hint}</p>
          </details>

          {solved && (
            <section className="prose">
              <h2>Why it worked</h2>
              <p className="lesson">{challenge.lesson}</p>
            </section>
          )}
        </div>

        <aside className="challenge-side" aria-label="Your flag">
          {user.verified ? (
            <FlagForm
              key={week}
              action={submitFlagAction.bind(null, slug)}
              solved={solved}
              position={position}
              rings={challenges.map((c) => solvedSlugs.includes(c.slug))}
              points={standing?.points ?? 0}
            />
          ) : (
            <p>
              You can work on this now. To submit the flag,{" "}
              <Link href="/verify">confirm your email</Link> first.
            </p>
          )}
          {solved && (
            <>
              <p>This challenge reopens on Monday with a new flag.</p>
              {next ? (
                <p>
                  Next unsolved challenge:{" "}
                  <Link href={`/challenges/${next.slug}`}>{next.title}</Link>
                </p>
              ) : (
                <p>
                  That was the last ring. <Link href="/">See the open lock</Link>
                </p>
              )}
            </>
          )}
          <p className="scope muted">
            Attack only this challenge: the text here and any page or file it links to. The rest of
            the site, its accounts and other players are off limits. Elsewhere, test only systems
            you own or have permission to test.
          </p>
        </aside>
      </div>
    </>
  );
}
