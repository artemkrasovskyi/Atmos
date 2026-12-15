import { Link } from "@tanstack/react-router";
import { buttonVariants } from "../ui/button";
import { WeatherWidgets } from "../../features/weather/current-weather-panel";
import { DailyForecastSection } from "../../features/weather/daily-forecast-section";
import { OverviewWeatherProvider } from "../../features/weather/overview-weather-context";
import { MapPanel } from "../../features/map/map-panel";
import { LocationSearch } from "../../features/location-search/location-search";
import { ErrorState } from "../ui/states";

/**
 * Overview layout. Map and widgets start on one shared line below the header row; at lg the
 * map column and the widgets column scroll independently, below lg everything flows in order.
 */
export function OverviewPage() {
  return (
    <OverviewWeatherProvider>
      <div className="flex min-h-full flex-col gap-4 p-4 lg:grid lg:h-full lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_minmax(0,1fr)]">
        {/* Header spans the whole workspace: title block left, location context, search at the right edge. */}
        <header className="relative z-20 flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2 lg:col-span-2">
          <div className="min-w-0 flex-none">
            <h1 className="text-xl font-semibold">Overview</h1>
            <p className="text-xs text-muted">Global weather at a glance</p>
          </div>
          <div className="w-full sm:w-72 ml-auto lg:w-[23rem]">
            <LocationSearch />
          </div>
        </header>
        {/* relative: scroll regions must be the containing block of their absolutely positioned (sr-only) descendants, otherwise those escape the clip and inflate the document scroll range */}
        <div className="relative flex min-w-0 flex-col gap-4 lg:col-start-1 lg:overflow-y-auto lg:overscroll-contain">
          <MapPanel />
          <DailyForecastSection />
        </div>
        <aside
          aria-label="Widgets"
          className="relative min-w-0 lg:col-start-2 lg:row-start-2 lg:overflow-y-auto lg:overscroll-contain"
        >
          <WeatherWidgets />
        </aside>
      </div>
    </OverviewWeatherProvider>
  );
}

const overviewLink = (
  <Link to="/" className={buttonVariants({ variant: "secondary" })}>
    Back to Overview
  </Link>
);

export const NotFoundPage = () => (
  <div className="p-4">
    <ErrorState title="Page not found" description="This page doesn't exist." action={overviewLink} />
  </div>
);

export const RouteError = () => (
  <div className="p-4">
    <ErrorState title="Something went wrong" description="This section failed to load." action={overviewLink} />
  </div>
);
