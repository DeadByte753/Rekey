import Link from "next/link";
import type { ChallengeSummary } from "../lib/types.ts";
import { categoryNames, Pin } from "./Pin.tsx";

/** Pass `solved` only for a signed-in player; without it the state column is left out. */
export function ChallengeList({
  challenges,
  solved,
}: {
  challenges: ChallengeSummary[];
  solved?: string[];
}) {
  return (
    <ul className={solved ? "challenge-list challenge-list-state" : "challenge-list"}>
      {challenges.map((challenge) => (
        <li key={challenge.slug} className="challenge-row">
          <Pin challenge={challenge} size={15} />
          <Link className="challenge-title" href={`/challenges/${challenge.slug}`}>
            {challenge.title}
          </Link>{" "}
          <span className="challenge-facts">
            <span>{categoryNames[challenge.category]}</span>{" "}
            <span className="capitalize">{challenge.difficulty}</span>{" "}
            <span className="challenge-points">{challenge.points} points</span>
          </span>{" "}
          {solved && <SolvedState solved={solved.includes(challenge.slug)} />}
        </li>
      ))}
    </ul>
  );
}

function SolvedState({ solved }: { solved: boolean }) {
  if (!solved) return <span className="challenge-state muted">Not solved</span>;
  return (
    <span className="challenge-state">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
      Solved
    </span>
  );
}
