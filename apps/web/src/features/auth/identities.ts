import type { AuthUser } from "./types";

/** Closed set of synthetic identities. Nothing here is real personal data. */
export const IDENTITIES = {
  "demo-email": {
    id: "demo-email",
    name: "Demo User",
    email: "demo.user@atmos.example",
    initials: "DU",
    provider: "email",
  },
  "demo-google": {
    id: "demo-google",
    name: "Google Demo",
    email: "google.demo@atmos.example",
    initials: "GD",
    provider: "google",
  },
} as const satisfies Record<string, AuthUser>;

export type IdentityId = keyof typeof IDENTITIES;

export const isIdentityId = (v: unknown): v is IdentityId =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(IDENTITIES, v);
