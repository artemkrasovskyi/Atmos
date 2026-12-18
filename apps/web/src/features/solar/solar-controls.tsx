import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { CalendarDays, Check, ChevronDown, MapPin } from "lucide-react";
import type { Location } from "@atmos/contracts";
import { cn } from "../../lib/cn";
import { LocationSearch } from "../location-search/location-search";
import { baseLabel } from "../location-search/location-search-helpers";
import { UNAVAILABLE } from "./format";
import { civilDateLabel } from "./time";
import type { CivilDate } from "./types";

const CONTROL =
  "flex h-full min-h-[68px] w-full min-w-0 items-center gap-3 rounded-panel border border-border bg-surface p-3 text-left transition-colors";
const ICON_BOX = "grid size-9 shrink-0 place-items-center rounded-control bg-surface-2 text-accent";

export function SolarControls({
  displayed,
  isDefault,
  pending,
  dateControlDisabled,
  controlDate,
  windowDates,
  today,
  selectedDate,
  onSelectDate,
}: {
  displayed: Location;
  isDefault: boolean;
  pending: Location | undefined;
  dateControlDisabled: boolean;
  controlDate: CivilDate | undefined;
  windowDates: CivilDate[] | undefined;
  today: CivilDate | undefined;
  selectedDate: CivilDate | undefined;
  onSelectDate: (date: CivilDate) => void;
}) {
  const [open, setOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const locationRootRef = useRef<HTMLDivElement>(null);
  const locationButtonRef = useRef<HTMLButtonElement>(null);
  const locationPanelRef = useRef<HTMLDivElement>(null);
  const pointerDismissRef = useRef(false);
  const controlId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const menuId = `${controlId}-date-menu`;
  const chooserId = `${controlId}-location-chooser`;
  const options = useMemo(() => windowDates ?? [], [windowDates]);
  const canOpen = !dateControlDisabled && options.length > 0;

  useEffect(() => {
    if (!open) return;
    const initial =
      options.findIndex((date) => date === (selectedDate ?? controlDate ?? today));
    const target = optionRefs.current[initial >= 0 ? initial : 0];
    target?.focus();
  }, [open, options, selectedDate, controlDate, today]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (dateControlDisabled) setOpen(false);
  }, [dateControlDisabled]);

  useEffect(() => {
    if (!locationOpen) return;
    pointerDismissRef.current = false;
    const onPointerDown = (event: PointerEvent) => {
      pointerDismissRef.current = !locationRootRef.current?.contains(event.target as Node);
    };
    const onClick = () => {
      if (pointerDismissRef.current) {
        setLocationOpen(false);
        pointerDismissRef.current = false;
      }
    };
    const onKeyDown = () => {
      pointerDismissRef.current = false;
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [locationOpen]);

  const closeMenu = (restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  };

  const closeLocation = (restoreFocus: boolean) => {
    setLocationOpen(false);
    if (restoreFocus) locationButtonRef.current?.focus();
  };

  const toggleLocation = () => {
    if (locationOpen) {
      closeLocation(true);
      return;
    }
    setOpen(false);
    setLocationOpen(true);
  };

  const onLocationBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!locationOpen) return;
    if (pointerDismissRef.current) return;
    const next = event.relatedTarget as Node | null;
    if (next && !locationPanelRef.current?.contains(next)) {
      setLocationOpen(false);
    }
  };

  const onLocationKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!locationOpen || event.key !== "Escape") return;
    event.preventDefault();
    closeLocation(true);
  };

  const choose = (date: CivilDate) => {
    onSelectDate(date);
    closeMenu(true);
  };

  const onButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!canOpen) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setLocationOpen(false);
        setOpen(true);
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (options.length === 0) return;
    const currentIndex = optionRefs.current.findIndex(
      (element) => element === document.activeElement,
    );
    let next = currentIndex;
    if (event.key === "ArrowDown") next = (currentIndex + 1 + options.length) % options.length;
    else if (event.key === "ArrowUp")
      next = (currentIndex - 1 + options.length) % options.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = options.length - 1;
    else if (event.key === "Tab") {
      setOpen(false);
      return;
    } else return;
    event.preventDefault();
    optionRefs.current[next]?.focus();
  };

  const dateValue = controlDate ? civilDateLabel(controlDate, "weekday-long") : UNAVAILABLE;
  const dateStatus = dateControlDisabled
    ? controlDate
      ? "Previous result · locked"
      : "Unavailable"
    : controlDate && today && controlDate === today
      ? "Today · selected"
      : "Selected day";
  const locationStatus = isDefault
    ? "Default location · Weather not confirmed"
    : "Active location";

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      <div
        ref={locationRootRef}
        className="relative min-w-0"
        onBlur={onLocationBlur}
        onKeyDown={onLocationKeyDown}
      >
        <button
          ref={locationButtonRef}
          type="button"
          data-testid="saa-location-control"
          aria-haspopup="dialog"
          aria-expanded={locationOpen}
          aria-controls={locationOpen ? chooserId : undefined}
          aria-label={`Location: ${baseLabel(displayed)}. Choose city`}
          onClick={toggleLocation}
          onMouseDown={(event) => {
            if (locationOpen) event.preventDefault();
          }}
          className={cn(CONTROL, "h-auto min-h-[68px] hover:border-accent/60 sm:h-full")}
        >
          <span aria-hidden className={ICON_BOX}>
            <MapPin className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] leading-4 text-muted">Location</span>
            <span className="block truncate text-sm leading-5 font-medium text-fg">
              {baseLabel(displayed)}
            </span>
            <span className="block truncate text-[10px] leading-4 text-muted">
              {pending && pending.id !== displayed.id
                ? `${locationStatus} · pending ${baseLabel(pending)}`
                : locationStatus}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 text-muted transition-transform", locationOpen && "rotate-180")}
          />
        </button>
        {locationOpen && (
          <div
            ref={locationPanelRef}
            id={chooserId}
            role="dialog"
            aria-label="Choose a city"
            data-testid="saa-location-chooser"
            className="relative z-40 mt-1 w-full rounded-panel border border-border bg-surface-2 p-2 shadow-xl sm:absolute sm:inset-x-0 sm:top-full"
          >
            <LocationSearch
              ariaLabel="Search city in Location chooser"
              className="w-full max-w-none"
              popupClassName="static sm:absolute"
              onSelected={() => closeLocation(true)}
              autoFocus
            />
          </div>
        )}
      </div>

      <div ref={rootRef} className="relative min-w-0">
        <button
          ref={buttonRef}
          type="button"
          data-testid="saa-date-control"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={`Date: ${dateValue}. ${dateStatus}`}
          disabled={!canOpen}
          onClick={() => {
            if (!canOpen) return;
            if (open) setOpen(false);
            else {
              setLocationOpen(false);
              setOpen(true);
            }
          }}
          onKeyDown={onButtonKeyDown}
          className={cn(
            CONTROL,
            canOpen ? "hover:border-accent/60" : "cursor-not-allowed opacity-70",
          )}
        >
          <span aria-hidden className={ICON_BOX}>
            <CalendarDays className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] leading-4 text-muted">Date</span>
            <span
              data-testid="saa-date-value"
              className="block break-words text-sm leading-5 font-medium text-fg"
            >
              {dateValue}
            </span>
            <span
              data-testid="saa-date-status"
              className="block truncate text-[10px] leading-4 text-muted"
            >
              {dateStatus}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
          />
        </button>
        {open && canOpen && (
          <div
            id={menuId}
            data-testid="saa-date-menu"
            role="menu"
            aria-label="Select a date in the seven-day solar forecast"
            onKeyDown={onMenuKeyDown}
            className="absolute inset-x-0 top-full z-40 mt-1 max-h-80 overflow-y-auto rounded-panel border border-border bg-surface-2 p-1 shadow-xl"
          >
            {options.map((date, index) => {
              const selected = date === selectedDate;
              const label = `${civilDateLabel(date, "weekday-long")}${date === today ? " · Today" : ""}`;
              return (
                <button
                  key={date}
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  data-testid="saa-date-option"
                  data-date={date}
                  onClick={() => choose(date)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-xs transition-colors",
                    selected
                      ? "border border-[#f0b35a] bg-[#f0b35a]/10 text-fg"
                      : "border border-transparent text-muted hover:bg-border/50 hover:text-fg",
                  )}
                >
                  <span>{label}</span>
                  {selected && <Check aria-hidden className="size-3.5 shrink-0 text-[#f0b35a]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
