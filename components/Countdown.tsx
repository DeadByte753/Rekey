"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const REFRESH_EVERY = 10 * SECOND;

function count(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

function describe(ms: number): string {
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);
  const seconds = Math.floor((ms % MINUTE) / SECOND);
  if (days > 0) return `${count(days, "day")} ${count(hours, "hour")}`;
  if (hours > 0) return `${count(hours, "hour")} ${count(minutes, "minute")}`;
  return `${count(minutes, "minute")} ${count(seconds, "second")}`;
}

function inVisitorsZone(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Not a live region, so screen readers read it on demand and never on each tick. */
export function Countdown({ resetAt }: { resetAt: string }) {
  const router = useRouter();
  // Unknown until mounted, so the server and the first client render agree.
  const [now, setNow] = useState<number | null>(null);
  const lastRefresh = useRef(0);
  const target = Date.parse(resetAt);

  useEffect(() => {
    const tick = () => {
      const time = Date.now();
      setNow(time);
      // The refreshed page brings the next resetAt. If this clock runs ahead of
      // the server's, the date comes back unchanged, so ask again in a while.
      if (time >= target && time - lastRefresh.current >= REFRESH_EVERY) {
        lastRefresh.current = time;
        router.refresh();
      }
    };
    tick();
    const timer = setInterval(tick, SECOND);
    return () => clearInterval(timer);
  }, [target, router]);

  if (now === null) {
    return (
      <div className="countdown">
        <p className="countdown-left">Resets on Monday</p>
        <p className="muted">At 00:00 UTC</p>
      </div>
    );
  }
  return (
    <div className="countdown">
      <p className="countdown-left">
        {now >= target ? "Resetting now" : `Resets in ${describe(target - now)}`}
      </p>
      <p className="muted">
        <time dateTime={resetAt}>{inVisitorsZone(new Date(target))}</time>, your time
      </p>
    </div>
  );
}
