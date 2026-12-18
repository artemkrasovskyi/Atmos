import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_CLIMATE_UNITS, type ClimateUnits } from "./units";

const ClimateUnitsContext = createContext<ClimateUnits>(DEFAULT_CLIMATE_UNITS);

/** Controlled unit input for presentation/tests; no preference UI or persistence is added here. */
export function ClimateUnitsProvider({
  units = DEFAULT_CLIMATE_UNITS,
  children,
}: {
  units?: ClimateUnits;
  children: ReactNode;
}) {
  return <ClimateUnitsContext.Provider value={units}>{children}</ClimateUnitsContext.Provider>;
}

export const useClimateUnits = () => useContext(ClimateUnitsContext);
