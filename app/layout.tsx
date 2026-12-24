import type { Metadata } from "next";
import { Archivo, Dela_Gothic_One } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentUser } from "../lib/auth.ts";
import { logOut } from "./actions.ts";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"] });
const display = Dela_Gothic_One({ weight: "400", subsets: ["latin"], variable: "--display-font" });

export const metadata: Metadata = {
  title: { default: "Rekey: weekly hacking puzzles for beginners", template: "%s | Rekey" },
  description:
    "Ten small hacking puzzles for beginners. Find the flags, set the rings, and start again every Monday.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en" className={`${archivo.className} ${display.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <Link className="wordmark" href="/">
            Rekey
          </Link>
          <nav className="site-nav" aria-label="Main">
            <Link className="nav-link" href="/#challenges">
              Challenges
            </Link>
            <Link className="nav-link" href="/leaderboard">
              Leaderboard
            </Link>
          </nav>
          <div className="account">
            {user ? (
              <>
                {user.isAdmin && (
                  <Link className="nav-link" href="/admin">
                    Admin
                  </Link>
                )}
                <span className="account-name">{user.username}</span>
                <form action={logOut}>
                  <button className="nav-link">Log out</button>
                </form>
              </>
            ) : (
              <>
                <Link className="nav-link" href="/login">
                  Log in
                </Link>
                <Link className="nav-link" href="/signup">
                  Create account
                </Link>
              </>
            )}
          </div>
        </header>
        {user && !user.verified && (
          <p className="notice">
            Confirm your email to submit flags. <Link href="/verify">Confirm email</Link>
          </p>
        )}
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </body>
    </html>
  );
}
