import { createHash, randomBytes } from "node:crypto";

/** An unguessable token for a cookie or a link. Store only its hash. */
export const newToken = () => randomBytes(32).toString("base64url");

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
