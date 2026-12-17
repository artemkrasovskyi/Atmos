import { LoaderCircle, LogIn, LogOut, UserPlus } from "lucide-react";
import { cn } from "../../lib/cn";
import { Button } from "../../components/ui/button";
import { IconButton } from "../../components/ui/icon-button";
import { Tooltip } from "../../components/ui/tooltip";
import { useAccount } from "./account-context";

/** Shell account surface: checking, guest, error/retry or authenticated. Renders nothing when mock auth is off. */
export function AccountArea({ collapsed }: { collapsed: boolean }) {
  const account = useAccount();
  if (!account) return null;
  const label = cn(collapsed && "md:sr-only");
  const { session } = account;
  const signOutFailed = account.error?.kind === "signOut";
  const signingOut = account.pending === "signOut";

  return (
    <section
      aria-label="Account"
      data-testid="account-area"
      className={cn(
        "flex w-full flex-col gap-2 border-t border-border pt-2 md:mt-auto md:w-auto md:border-sidebar-divider md:pt-3",
        collapsed ? "md:mx-0 md:items-center md:border-t-0" : "md:mx-2",
      )}
    >
      {session.status === "checking" && (
        <p
          role="status"
          className={cn(
            "px-2 text-sm text-muted md:text-sidebar-muted",
            collapsed && "md:px-0 md:text-center md:text-xs",
          )}
        >
          <span className={collapsed ? "md:sr-only" : undefined}>Checking session…</span>
          {collapsed && (
            <span aria-hidden className="hidden md:inline">
              …
            </span>
          )}
        </p>
      )}

      {session.status === "error" && (
        <div role="alert" className={cn("flex flex-col gap-1 px-2 text-sm md:px-0", collapsed && "md:items-center")}>
          {/* Visible in every layout; the 80px rail uses a short wrapped message instead of hiding it. */}
          <span data-testid="account-session-error" className="text-danger">
            {collapsed ? (
              <>
                <span className="md:hidden">Couldn't check your session.</span>
                <span className="hidden text-center text-[11px] leading-tight md:block">Session check failed</span>
              </>
            ) : (
              "Couldn't check your session."
            )}
          </span>
          <Button
            variant="secondary"
            data-account-focus
            aria-label="Retry session check"
            className={cn(collapsed && "md:px-2 md:text-xs")}
            onClick={account.retrySession}
          >
            Retry
          </Button>
        </div>
      )}

      {session.status === "guest" && (
        <div className={cn("flex flex-wrap gap-2 md:flex-col", collapsed && "md:items-center")}>
          {collapsed && (
            <>
              <IconButton
                label="Sign in"
                data-account-focus
                className="hidden md:inline-flex md:text-sidebar-icon md:hover:bg-sidebar-active md:hover:text-sidebar-foreground"
                onClick={(e) => account.openDialog("sign-in", e.currentTarget)}
              >
                <LogIn aria-hidden className="size-5" />
              </IconButton>
              <IconButton
                label="Sign up"
                data-account-focus
                className="hidden md:inline-flex md:text-sidebar-icon md:hover:bg-sidebar-active md:hover:text-sidebar-foreground"
                onClick={(e) => account.openDialog("sign-up", e.currentTarget)}
              >
                <UserPlus aria-hidden className="size-5" />
              </IconButton>
            </>
          )}
          <Button
            data-account-focus
            className={cn("justify-start", collapsed && "md:hidden")}
            onClick={(e) => account.openDialog("sign-in", e.currentTarget)}
          >
            <LogIn aria-hidden className="size-4" />
            Sign in
          </Button>
          <Button
            variant="secondary"
            data-account-focus
            className={cn("justify-start", collapsed && "md:hidden")}
            onClick={(e) => account.openDialog("sign-up", e.currentTarget)}
          >
            <UserPlus aria-hidden className="size-4" />
            Sign up
          </Button>
        </div>
      )}

      {session.status === "authenticated" && (
        <div className={cn("flex items-center gap-2 px-1 md:px-0", collapsed && "md:flex-col")}>
          <Tooltip label={session.user.name}>
            <span
              data-testid="account-initials"
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-accent md:size-8 md:bg-sidebar-avatar md:text-sidebar-active-foreground"
            >
              {session.user.initials}
            </span>
          </Tooltip>
          <span
            data-testid="account-name"
            className={cn(
              "min-w-0 flex-1 truncate text-sm md:text-[13px] md:font-medium md:text-sidebar-foreground",
              label,
            )}
          >
            {session.user.name}
          </span>
          {collapsed && (
            <IconButton
              label={signingOut ? "Signing out…" : "Sign out"}
              data-account-focus
              aria-disabled={signingOut}
              aria-busy={signingOut || undefined}
              onClick={() => !signingOut && account.signOut()}
              className={cn(
                "hidden md:inline-flex",
                signingOut
                  ? "md:cursor-not-allowed md:text-sidebar-active-foreground md:hover:bg-transparent md:hover:text-sidebar-active-foreground"
                  : "md:text-sidebar-icon md:hover:bg-sidebar-active md:hover:text-sidebar-foreground",
              )}
            >
              {signingOut ? (
                <LoaderCircle aria-hidden className="size-5 animate-spin" />
              ) : (
                <LogOut aria-hidden className="size-5" />
              )}
            </IconButton>
          )}
          <Button
            variant="ghost"
            data-account-focus
            aria-disabled={signingOut}
            className={cn(
              "md:text-sidebar-muted md:hover:bg-sidebar-active md:hover:text-sidebar-foreground",
              collapsed && "md:hidden",
            )}
            onClick={() => !signingOut && account.signOut()}
          >
            <LogOut aria-hidden className="size-4" />
            {signingOut ? "Signing out…" : signOutFailed ? "Retry sign out" : "Sign out"}
          </Button>
        </div>
      )}

      {signOutFailed && (
        <p
          role="alert"
          data-testid="account-signout-error"
          className={cn(
            "px-2 text-xs text-danger md:px-0",
            collapsed && "md:text-center md:text-[11px] md:leading-tight",
          )}
        >
          {collapsed ? (
            <>
              <span className="md:hidden">Couldn't sign you out. Please try again.</span>
              <span className="hidden md:inline">Sign out failed</span>
            </>
          ) : (
            "Couldn't sign you out. Please try again."
          )}
        </p>
      )}

      <p
        data-testid="account-demo-label"
        title="Demonstration only — no real accounts"
        className={cn("px-2 text-[11px] text-muted md:px-0 md:text-sidebar-muted", collapsed && "md:text-center")}
      >
        {collapsed ? (
          <>
            <span className="md:hidden">Demo mode</span>
            <span className="hidden md:inline">Demo</span>
          </>
        ) : (
          "Demo mode — not real sign-in"
        )}
      </p>
    </section>
  );
}
