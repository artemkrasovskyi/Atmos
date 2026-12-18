import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";
import type { Location } from "@atmos/contracts";
import { useLocationStore } from "../../store/location";
import { cn } from "../../lib/cn";
import { Button } from "../../components/ui/button";
import { IconButton } from "../../components/ui/icon-button";
import { Input } from "../../components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/states";
import { useLocationSearch } from "./use-location-search";
import { optionLabels } from "./location-search-helpers";

export interface LocationSearchProps {
  /** Contextual accessible name for the combobox (defaults to "Search city"). */
  ariaLabel?: string;
  className?: string;
  popupClassName?: string;
  /** Called after a result has been chosen, for presentation layers that close around the search. */
  onSelected?: (location: Location) => void;
  autoFocus?: boolean;
}

export function LocationSearch({
  ariaLabel = "Search city",
  className,
  popupClassName,
  onSelected,
  autoFocus = false,
}: LocationSearchProps = {}) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const listId = `${uid}-list`;
  const selectCandidate = useLocationStore((s) => s.selectCandidate);
  const { status, results, errorKind, retry } = useLocationSearch(input);
  const labels = useMemo(() => optionLabels(results), [results]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => setHighlight(-1), [results]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const showPopup = open && status !== "idle";
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const choose = (location: Location) => {
    selectCandidate(location);
    setOpen(false);
    setHighlight(-1);
    onSelected?.(location);
  };

  const retrySearch = () => {
    retry();
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (status === "idle") return;
      e.preventDefault();
      const down = e.key === "ArrowDown";
      if (!open) {
        setOpen(true);
        setHighlight(results.length === 0 ? -1 : down ? 0 : results.length - 1);
        return;
      }
      if (results.length === 0) return;
      const step = down ? 1 : -1;
      setHighlight((h) => (h < 0 ? (down ? 0 : results.length - 1) : (h + step + results.length) % results.length));
    } else if (e.key === "Enter" && showPopup && highlight >= 0 && results[highlight]) {
      e.preventDefault();
      choose(results[highlight]);
    }
  };

  const statusText =
    status === "loading"
      ? "Searching…"
      : status === "success"
        ? `${results.length} ${results.length === 1 ? "city" : "cities"} found`
        : status === "empty"
          ? "No cities found"
          : status === "error"
            ? "City search failed"
            : "";

  return (
    <div
      ref={rootRef}
      className={cn("relative max-w-md", className)}
      onBlur={(e) => {
        // Focus moving outside the search (e.g. Tab) dismisses the list.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        />
        <Input
          ref={inputRef}
          role="combobox"
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={showPopup}
          aria-controls={listId}
          aria-activedescendant={showPopup && highlight >= 0 ? optionId(highlight) : undefined}
          autoComplete="off"
          placeholder="Search city…"
          className="h-10 pl-9 pr-10"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {input && (
          <IconButton
            label="Clear search"
            className="absolute right-1 top-1 size-8"
            onClick={() => {
              setInput("");
              setOpen(false);
              inputRef.current?.focus();
            }}
          >
            <X aria-hidden className="size-4" />
          </IconButton>
        )}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {statusText}
      </div>

      {showPopup && (
        <div
          className={cn(
            "absolute inset-x-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-panel border border-border bg-surface-2 shadow-xl",
            popupClassName,
          )}
        >
          {status === "loading" && <LoadingState label="Searching…" />}
          {status === "empty" && <EmptyState title="No cities found" description="Try a different spelling." />}
          {status === "error" && (
            <ErrorState
              title="Search unavailable"
              description={
                errorKind === "invalid-payload"
                  ? "The search service sent an unexpected response."
                  : "We couldn't search cities right now."
              }
              action={
                <Button variant="secondary" onClick={retrySearch}>
                  Retry
                </Button>
              }
            />
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label="City results"
            hidden={status !== "success"}
            className="m-0 list-none p-1"
          >
            {results.map((l, i) => (
              <li
                key={l.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === highlight}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(l)}
                onMouseMove={() => setHighlight(i)}
                className={
                  "cursor-pointer rounded-control px-3 py-2 text-sm " +
                  (i === highlight ? "bg-accent/20 text-fg" : "text-muted hover:bg-border/50")
                }
              >
                {labels[i]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
