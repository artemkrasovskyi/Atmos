/**
 * Public Mapbox token from `VITE_MAPBOX_ACCESS_TOKEN`. Only public `pk.` tokens are accepted;
 * anything else (absent, blank, or a secret `sk.` token) counts as "not configured".
 */
export function getMapboxToken(): string | undefined {
  const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim();
  return token && token.startsWith("pk.") ? token : undefined;
}
