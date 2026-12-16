import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAuthMockEnabled } from "./config";
import { loadAuthSource } from "./source";
import {
  AuthError,
  type AuthErrorCode,
  type AuthSource,
  type AuthUser,
  type SessionState,
  type SignInInput,
  type SignUpInput,
} from "./types";

export type DialogMode = "sign-in" | "sign-up";
export type ActionKind = "signIn" | "signUp" | "google" | "signOut";
export interface ActionError {
  kind: ActionKind;
  code: AuthErrorCode;
}
export type AccountSession =
  { status: "checking" } | { status: "error" } | { status: "guest" } | { status: "authenticated"; user: AuthUser };

export interface AccountController {
  session: AccountSession;
  retrySession: () => void;
  dialog: DialogMode | null;
  openDialog: (mode: DialogMode, opener?: HTMLElement | null) => void;
  switchDialog: (mode: DialogMode) => void;
  closeDialog: () => void;
  pending: ActionKind | null;
  error: ActionError | null;
  clearError: () => void;
  signIn: (input: SignInInput) => void;
  signUp: (input: SignUpInput) => void;
  signInWithGoogle: () => void;
  signOut: () => void;
}

const SESSION_KEY = ["auth", "session"] as const;
const AccountContext = createContext<AccountController | null>(null);

/** null when mock authentication is not enabled: the shell then renders no account surface. */
export const useAccount = () => useContext(AccountContext);

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";
const toCode = (e: unknown): AuthErrorCode => (e instanceof AuthError ? e.code : "service-error");

/** Moves focus to a usable account control after a dialog closes. */
function focusAccountControl(opener: HTMLElement | null) {
  const visible = (el: Element | null): el is HTMLElement =>
    el instanceof HTMLElement && el.isConnected && el.getClientRects().length > 0;
  const target = visible(opener) ? opener : [...document.querySelectorAll("[data-account-focus]")].find(visible);
  target?.focus();
}

export function AccountProvider({ children, source }: { children: ReactNode; source?: AuthSource }) {
  // Disabled: same public routes, no session query, no storage access, no controls.
  if (!source && !isAuthMockEnabled()) return <>{children}</>;
  return <EnabledAccountProvider source={source}>{children}</EnabledAccountProvider>;
}

function EnabledAccountProvider({ children, source }: { children: ReactNode; source?: AuthSource }) {
  const queryClient = useQueryClient();
  const resolve = useCallback(() => (source ? Promise.resolve(source) : loadAuthSource()), [source]);

  const query = useQuery({
    queryKey: SESSION_KEY,
    queryFn: async ({ signal }): Promise<SessionState> => (await resolve()).getSession(signal),
    retry: false,
    retryOnMount: false,
    staleTime: Infinity,
    refetchInterval: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [pending, setPending] = useState<ActionKind | null>(null);
  const [error, setError] = useState<ActionError | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const attemptRef = useRef<{ id: number; controller: AbortController } | null>(null);
  const counter = useRef(0);

  const cancelActive = useCallback(() => {
    attemptRef.current?.controller.abort();
    attemptRef.current = null;
    setPending(null);
  }, []);

  // Leaving the shell cancels whatever is in flight.
  useEffect(() => cancelActive, [cancelActive]);

  const closeDialog = useCallback(() => {
    cancelActive();
    setError(null);
    setDialog(null);
    const opener = openerRef.current;
    openerRef.current = null;
    // Wait for the dialog to unmount and the account area to settle.
    requestAnimationFrame(() => focusAccountControl(opener));
  }, [cancelActive]);

  const openDialog = useCallback(
    (mode: DialogMode, opener?: HTMLElement | null) => {
      cancelActive();
      setError(null);
      openerRef.current = opener ?? null;
      setDialog(mode);
    },
    [cancelActive],
  );

  const switchDialog = useCallback(
    (mode: DialogMode) => {
      cancelActive();
      setError(null);
      setDialog(mode);
    },
    [cancelActive],
  );

  /** Single-flight: a second action while one is pending is ignored. */
  const run = useCallback(
    (kind: ActionKind, work: (s: AuthSource, signal: AbortSignal) => Promise<AuthUser | void>) => {
      if (attemptRef.current) return;
      const attempt = { id: ++counter.current, controller: new AbortController() };
      attemptRef.current = attempt;
      setPending(kind);
      setError(null);
      void (async () => {
        try {
          const result = await work(await resolve(), attempt.controller.signal);
          if (attemptRef.current !== attempt || attempt.controller.signal.aborted) return;
          // A superseded lookup must not restore identity after this newer decision.
          await queryClient.cancelQueries({ queryKey: SESSION_KEY });
          if (kind === "signOut") {
            queryClient.setQueryData<SessionState>(SESSION_KEY, { status: "guest" });
          } else {
            queryClient.setQueryData<SessionState>(SESSION_KEY, {
              status: "authenticated",
              user: result as AuthUser,
            });
            setDialog(null);
            const opener = openerRef.current;
            openerRef.current = null;
            requestAnimationFrame(() => focusAccountControl(opener));
          }
          attemptRef.current = null;
          setPending(null);
        } catch (e) {
          if (attemptRef.current !== attempt || isAbort(e) || attempt.controller.signal.aborted) return;
          attemptRef.current = null;
          setPending(null);
          setError({ kind, code: toCode(e) });
        }
      })();
    },
    [queryClient, resolve],
  );

  const session: AccountSession = query.data
    ? query.data
    : query.isError && !query.isFetching
      ? { status: "error" }
      : { status: "checking" };

  const value = useMemo<AccountController>(
    () => ({
      session,
      retrySession: () => void query.refetch(),
      dialog,
      openDialog,
      switchDialog,
      closeDialog,
      pending,
      error,
      clearError: () => setError(null),
      signIn: (input) => run("signIn", (s, sig) => s.signIn(input, sig)),
      signUp: (input) => run("signUp", (s, sig) => s.signUp(input, sig)),
      signInWithGoogle: () => run("google", (s, sig) => s.signInWithGoogle(sig)),
      signOut: () => run("signOut", (s, sig) => s.signOut(sig)),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session.status, query.data, dialog, pending, error, openDialog, switchDialog, closeDialog, run],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
