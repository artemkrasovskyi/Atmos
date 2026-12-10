import { useLocationStore, DEFAULT_LOCATION } from "../../store/location";
import { Panel } from "../../components/ui/panel";
import { baseLabel } from "./location-search-helpers";

const idTag = (id: number) => `ID ${id}`;

/** Distinct active / default / pending labels; a search choice never replaces the active city. */
export function LocationContext() {
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);

  return (
    <Panel className="flex flex-col gap-2 text-sm" aria-label="Location context">
      {active ? (
        <p data-testid="active-location">
          <span className="text-muted">Active location: </span>
          <strong>{baseLabel(active)}</strong> <span className="text-muted">({idTag(active.id)})</span>
        </p>
      ) : (
        <p data-testid="default-location">
          <span className="text-muted">Default location: </span>
          <strong>{baseLabel(DEFAULT_LOCATION)}</strong>{" "}
          <span className="text-muted">({idTag(DEFAULT_LOCATION.id)}) · awaiting weather confirmation</span>
        </p>
      )}
      {pending && (
        <p data-testid="pending-location">
          <span className="text-muted">Selected: </span>
          <strong>{baseLabel(pending)}</strong> <span className="text-muted">({idTag(pending.id)}) · awaiting weather confirmation</span>
        </p>
      )}
    </Panel>
  );
}
