import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { useAccount, type ActionKind, type DialogMode } from "./account-context";
import { signInSchema, signUpSchema, validate, type FieldErrors } from "./validation";
import type { AuthErrorCode } from "./types";

const COPY: Record<
  DialogMode,
  { title: string; submit: string; busy: string; switchText: string; switchTo: DialogMode; switchLabel: string }
> = {
  "sign-in": {
    title: "Sign in",
    submit: "Sign in",
    busy: "Signing in…",
    switchText: "New to Atmos?",
    switchTo: "sign-up",
    switchLabel: "Sign up",
  },
  "sign-up": {
    title: "Create account",
    submit: "Sign up",
    busy: "Creating account…",
    switchText: "Already have an account?",
    switchTo: "sign-in",
    switchLabel: "Sign in",
  },
};

const MESSAGES: Partial<Record<AuthErrorCode, string>> = {
  "invalid-credentials": "We couldn't sign you in. Check your email and password and try again.",
  "duplicate-account": "We couldn't create that account. Try signing in instead, or use a different email.",
  "service-error": "Something went wrong on our side. Please try again.",
  "storage-error": "This browser couldn't save the local session. Check storage settings and try again.",
  cancelled: "Local profile sign-in was cancelled. You're still signed out.",
  "provider-failed": "Local profile sign-in didn't complete. Please try again.",
};

const SESSION_CONTEXT: Record<DialogMode, string> = {
  "sign-in": "Browser-local session only — no online account or verification.",
  "sign-up": "Creates a browser-local profile, not an online account. No verification is performed.",
};

function PasswordField({
  id,
  error,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  error?: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        Password
      </label>
      <div className="relative">
        <Input
          id={id}
          name="password"
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="pr-10"
        />
        <button
          type="button"
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-control text-muted hover:text-fg"
        >
          {shown ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function TextField({
  id,
  label,
  name,
  type = "text",
  autoComplete,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  name: string;
  type?: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Keyed by mode, so switching remounts it and drops every typed value, including the password. */
function AuthForm({ mode }: { mode: DialogMode }) {
  const account = useAccount()!;
  const uid = useId();
  const copy = COPY[mode];
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"name" | "email" | "password">>({});
  const set = (k: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [k]: v }));
  const busy = account.pending !== null;
  const mine: ActionKind[] = mode === "sign-in" ? ["signIn"] : ["signUp"];
  const submitting = account.pending !== null && mine.includes(account.pending);
  const googleBusy = account.pending === "google";
  const failure = account.error && account.error.kind !== "signOut" ? account.error : null;
  const message = failure ? MESSAGES[failure.code] : undefined;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const errors =
      mode === "sign-in"
        ? validate(signInSchema, { email: values.email, password: values.password })
        : validate(signUpSchema, values);
    setFieldErrors(errors ?? {});
    if (errors) {
      const first = (["name", "email", "password"] as const).find((k) => errors[k as keyof typeof errors]);
      if (first) document.getElementById(`${uid}-${first}`)?.focus();
      return;
    }
    if (mode === "sign-in") account.signIn({ email: values.email.trim(), password: values.password });
    else account.signUp({ name: values.name.trim(), email: values.email.trim(), password: values.password });
  }

  return (
    <div className="flex flex-col gap-4">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4" aria-busy={busy}>
        {mode === "sign-up" && (
          <TextField
            id={`${uid}-name`}
            label="Name"
            name="name"
            autoComplete="name"
            value={values.name}
            onChange={set("name")}
            error={fieldErrors.name}
          />
        )}
        <TextField
          id={`${uid}-email`}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={set("email")}
          error={fieldErrors.email}
        />
        <PasswordField
          id={`${uid}-password`}
          value={values.password}
          onChange={set("password")}
          error={fieldErrors.password}
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        />
        {message && failure && failure.kind !== "google" && (
          <p
            role="alert"
            className="rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {message}
          </p>
        )}
        <Button type="submit" aria-disabled={busy} className={busy ? "opacity-60" : undefined}>
          {submitting ? copy.busy : copy.submit}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-xs text-muted" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          aria-disabled={busy}
          className={busy ? "opacity-60" : undefined}
          onClick={() => {
            if (!busy) account.signInWithGoogle();
          }}
        >
          {googleBusy ? "Using local profile…" : "Use local Google profile"}
        </Button>
        <p data-testid="auth-google-context" className="text-xs text-muted">
          Local profile only — no Google connection.
        </p>
        {message && failure?.kind === "google" && (
          <p
            role="alert"
            className="rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {message}
          </p>
        )}
      </div>
      <p className="text-center text-sm text-muted">
        {copy.switchText}{" "}
        <button
          type="button"
          onClick={() => account.switchDialog(copy.switchTo)}
          className="font-medium text-accent hover:underline"
        >
          {copy.switchLabel}
        </button>
      </p>
    </div>
  );
}

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keeps Tab / Shift+Tab inside the open modal, wrapping at both boundaries. */
function trapTab(e: KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== "Tab") return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.hasAttribute("disabled") && el.getClientRects().length > 0,
  );
  if (items.length === 0) return;
  const first = items[0]!;
  const last = items[items.length - 1]!;
  const active = document.activeElement;
  const inside = active instanceof HTMLElement && e.currentTarget.contains(active);
  if (e.shiftKey && (!inside || active === first)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (!inside || active === last)) {
    e.preventDefault();
    first.focus();
  }
}

export function AuthDialog() {
  const account = useAccount();
  const mode = account?.dialog ?? null;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !mode || el.open) return;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
  }, [mode]);

  // Deliberate focus on open and on mode change: the first field of the shown form.
  useEffect(() => {
    if (mode) ref.current?.querySelector<HTMLElement>("input")?.focus();
  }, [mode]);

  if (!account || !mode) return null;
  const copy = COPY[mode];
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={trapTab}
      onCancel={(e) => {
        e.preventDefault();
        account.closeDialog();
      }}
      onClick={(e) => {
        if (e.target === ref.current) account.closeDialog();
      }}
      className="m-auto max-h-[calc(100dvh-1rem)] w-[min(27.5rem,calc(100vw-1rem))] overflow-y-auto rounded-panel border border-border bg-surface p-6 text-fg shadow-2xl backdrop:bg-black/60"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 id={titleId} className="text-xl font-semibold">
            {copy.title}
          </h2>
          <p data-testid="auth-local-context" className="mt-1 text-xs text-muted">
            {SESSION_CONTEXT[mode]}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={account.closeDialog}
          className="flex size-8 shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface-2 hover:text-fg"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <AuthForm key={mode} mode={mode} />
    </dialog>
  );
}
