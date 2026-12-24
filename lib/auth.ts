import { cookies } from "next/headers";
import { cache } from "react";
import { createSession, deleteSession, getUserByToken, SESSION_SECONDS } from "./accounts.ts";
import type { User } from "./types.ts";

const COOKIE = "rekey_session";

/** The signed-in player, looked up at most once per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? getUserByToken(token) : null;
});

export async function startSession(userId: string): Promise<void> {
  const jar = await cookies();
  const previous = jar.get(COOKIE)?.value;
  if (previous) await deleteSession(previous);
  jar.set(COOKIE, await createSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.delete(COOKIE);
}
