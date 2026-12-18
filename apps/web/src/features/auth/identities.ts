import type { AuthUser } from "./types";

/** Closed set of synthetic identities. Nothing here is real personal data. */
export const IDENTITIES = {
  "demo-email": {
    id: "demo-email",
    name: "Local User",
    email: "local.user@atmos.example",
    initials: "LU",
    provider: "email",
  },
  "demo-google": {
    id: "demo-google",
    name: "Local Profile",
    email: "local.google@atmos.example",
    initials: "LP",
    provider: "google",
  },
} as const satisfies Record<string, AuthUser>;

export type IdentityId = keyof typeof IDENTITIES;

export const isIdentityId = (v: unknown): v is IdentityId =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(IDENTITIES, v);
