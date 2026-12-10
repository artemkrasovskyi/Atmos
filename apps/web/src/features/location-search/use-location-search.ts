import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchLocations } from "../../api/locations";
import { ApiError } from "../../api/errors";
import { dedupeById } from "./location-search-helpers";

export const SEARCH_DEBOUNCE_MS = 300;

export type SearchStatus = "idle" | "loading" | "success" | "empty" | "error";

export function useLocationSearch(input: string) {
  const trimmed = input.trim();
  const [debounced, setDebounced] = useState(trimmed);

  useEffect(() => {
    if (trimmed === "") {
      setDebounced("");
      return;
    }
    const t = setTimeout(() => setDebounced(trimmed), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [trimmed]);

  const query = useQuery({
    queryKey: ["locations", "search", debounced],
    queryFn: ({ signal }) => searchLocations(debounced, { signal }),
    select: dedupeById,
    enabled: debounced !== "",
    retry: false,
  });

  // Only ever present state that belongs to the current field text.
  const current = trimmed !== "" && debounced === trimmed;
  let status: SearchStatus = "idle";
  if (trimmed !== "") {
    if (!current || query.isPending) status = "loading";
    else if (query.isError) status = "error";
    else status = query.data.length === 0 ? "empty" : "success";
  }

  return {
    status,
    results: status === "success" ? query.data! : [],
    errorKind: status === "error" && query.error instanceof ApiError ? query.error.kind : undefined,
    retry: () => void query.refetch(),
  };
}
