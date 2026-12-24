"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkLogin, createUser } from "../lib/accounts.ts";
import { endSession, getCurrentUser, startSession } from "../lib/auth.ts";
import { submitFlag } from "../lib/game.ts";
import type { FormState, SubmitResult } from "../lib/types.ts";

// Every export here is a public endpoint: anyone can call it with anything.

/** A field can be missing or a file, whatever the form on the page looks like. */
function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = text(formData, "username").trim();
  const result = await createUser(username, text(formData, "password"));
  if (!result.ok) return { error: result.error, username };
  await startSession(result.user.id);
  redirect("/");
}

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = text(formData, "username").trim();
  const result = await checkLogin(username, text(formData, "password"));
  if (!result.ok) return { error: result.error, username };
  await startSession(result.user.id);
  redirect("/");
}

export async function logOut(): Promise<void> {
  await endSession();
  redirect("/");
}

export async function submitFlagAction(
  slug: string,
  _prev: SubmitResult | null,
  formData: FormData,
): Promise<SubmitResult> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (typeof slug !== "string") return { status: "wrong" };

  const result = await submitFlag(user.id, slug, text(formData, "flag"));
  if (result.status === "correct") {
    revalidatePath("/");
    revalidatePath(`/challenges/${slug}`);
    revalidatePath("/leaderboard");
  }
  return result;
}
