import { Link } from "@tanstack/react-router";
import { buttonVariants } from "../ui/button";
import { LocationContext } from "../../features/location-search/location-context";
import { LocationSearch } from "../../features/location-search/location-search";
import { EmptyState, ErrorState } from "../ui/states";

export function OverviewPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Overview</h1>
      <LocationSearch />
      <LocationContext />
      <EmptyState title="Nothing to show yet" description="The weather map and forecasts are coming in a later stage." />
    </div>
  );
}

const overviewLink = (
  <Link to="/" className={buttonVariants({ variant: "secondary" })}>
    Back to Overview
  </Link>
);

export const NotFoundPage = () => (
  <ErrorState title="Page not found" description="This page doesn't exist." action={overviewLink} />
);

export const RouteError = () => (
  <ErrorState title="Something went wrong" description="This section failed to load." action={overviewLink} />
);
