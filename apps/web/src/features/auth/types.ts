// Frontend-local auth types. They are NOT an approved API contract (see AF-TDEC-001).

export type AuthProvider = "email" | "google";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  provider: AuthProvider;
}

export type AuthErrorCode =
  "invalid-credentials" | "duplicate-account" | "cancelled" | "provider-failed" | "service-error" | "storage-error";

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "AuthError";
  }
}

export type SessionState = { status: "guest" } | { status: "authenticated"; user: AuthUser };

export interface SignInInput {
  email: string;
  password: string;
}
export interface SignUpInput extends SignInInput {
  name: string;
}

/** The only surface the UI knows. A real API adapter replaces the mock by implementing it. */
export interface AuthSource {
  signIn(input: SignInInput, signal?: AbortSignal): Promise<AuthUser>;
  signUp(input: SignUpInput, signal?: AbortSignal): Promise<AuthUser>;
  signInWithGoogle(signal?: AbortSignal): Promise<AuthUser>;
  getSession(signal?: AbortSignal): Promise<SessionState>;
  signOut(signal?: AbortSignal): Promise<void>;
}

export type AuthOperation = "signIn" | "signUp" | "signInWithGoogle" | "getSession" | "signOut";

/** What a test decides for one operation. Never receives submitted values. */
export interface ScenarioInstruction {
  outcome?: "ok" | "expired" | AuthErrorCode;
}
export type Scenario = (request: {
  operation: AuthOperation;
  call: number;
}) => Promise<ScenarioInstruction | undefined> | ScenarioInstruction | undefined;
