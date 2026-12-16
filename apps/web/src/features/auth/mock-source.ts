import { AUTH_MARKER_KEY } from "./config";
import { IDENTITIES, isIdentityId, type IdentityId } from "./identities";
import {
  AuthError,
  type AuthErrorCode,
  type AuthOperation,
  type AuthSource,
  type AuthUser,
  type Scenario,
  type SessionState,
} from "./types";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface MockSourceOptions {
  /** Defaults to window.localStorage, resolved lazily so a missing/denied store is a scoped failure. */
  storage?: () => StorageLike;
  /** Test-only outcome driver. Without it every operation succeeds deterministically. */
  scenario?: Scenario;
}

const storageError = () => new AuthError("storage-error");

/** Rejects as soon as the signal aborts; the underlying work may still finish and is then ignored. */
function raceAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}

export function createMockSource(options: MockSourceOptions = {}): AuthSource {
  const getStorage = options.storage ?? (() => window.localStorage);
  const calls: Record<AuthOperation, number> = { signIn: 0, signUp: 0, signInWithGoogle: 0, getSession: 0, signOut: 0 };

  const store = (): StorageLike => {
    try {
      return getStorage();
    } catch {
      throw storageError();
    }
  };

  /** Reads the marker. Invalid payloads are removed where possible and mean "no session". */
  function readMarker(): IdentityId | null {
    const s = store();
    let raw: string | null;
    try {
      raw = s.getItem(AUTH_MARKER_KEY);
    } catch {
      throw storageError();
    }
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        const p = parsed as { v?: unknown; identityId?: unknown };
        if (p.v === 1 && isIdentityId(p.identityId)) return p.identityId;
      }
    } catch {
      // corrupt JSON falls through to removal
    }
    try {
      s.removeItem(AUTH_MARKER_KEY);
    } catch {
      // best effort
    }
    return null;
  }

  function writeMarker(id: IdentityId) {
    try {
      store().setItem(AUTH_MARKER_KEY, JSON.stringify({ v: 1, identityId: id }));
    } catch (e) {
      throw e instanceof AuthError ? e : storageError();
    }
  }

  function clearMarker() {
    const s = store();
    try {
      s.removeItem(AUTH_MARKER_KEY);
      if (s.getItem(AUTH_MARKER_KEY) !== null) throw storageError();
    } catch (e) {
      throw e instanceof AuthError ? e : storageError();
    }
  }

  /** Awaits the scenario decision; throws the instructed failure; rejects on abort before any commit. */
  async function decide(operation: AuthOperation, signal?: AbortSignal) {
    const call = ++calls[operation];
    const instruction = await raceAbort(Promise.resolve(options.scenario?.({ operation, call })), signal);
    // Cancellation check happens before the caller mutates anything.
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const outcome = instruction?.outcome ?? "ok";
    if (outcome !== "ok" && outcome !== "expired") throw new AuthError(outcome as AuthErrorCode);
    return outcome;
  }

  async function authenticate(operation: AuthOperation, id: IdentityId, signal?: AbortSignal): Promise<AuthUser> {
    await decide(operation, signal);
    writeMarker(id);
    return IDENTITIES[id];
  }

  return {
    // Submitted values are intentionally ignored: the mock never inspects, stores or logs them.
    signIn: (_input, signal) => authenticate("signIn", "demo-email", signal),
    signUp: (_input, signal) => authenticate("signUp", "demo-email", signal),
    signInWithGoogle: (signal) => authenticate("signInWithGoogle", "demo-google", signal),
    async getSession(signal): Promise<SessionState> {
      const outcome = await decide("getSession", signal);
      if (outcome === "expired") {
        try {
          store().removeItem(AUTH_MARKER_KEY);
        } catch {
          // expired demo marker is removed where possible
        }
        return { status: "guest" };
      }
      const id = readMarker();
      return id ? { status: "authenticated", user: IDENTITIES[id] } : { status: "guest" };
    },
    async signOut(signal) {
      await decide("signOut", signal);
      clearMarker();
    },
  };
}
