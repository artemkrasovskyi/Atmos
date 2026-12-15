import { z } from "zod";

// Open-Meteo geocoding ID as a positive decimal string; the stable selection reference.
export const locationIdSchema = z.coerce.number().int().positive();

export const locationSchema = z.strictObject({
  id: locationIdSchema,
  city: z.string().min(1),
  country: z.string().min(1),
  countryCode: z.string().length(2),
  region: z.string().min(1).optional(),
  timeZone: z.string().min(1),
});

// An empty `locations` array is a successful search with no matches.
export const locationSearchResponseSchema = z.strictObject({
  locations: z.array(locationSchema),
});

export type Location = z.infer<typeof locationSchema>;
export type LocationSearchResponse = z.infer<typeof locationSearchResponseSchema>;

// City details: the normalized location plus validated coordinates (GET /api/weather/city?id=).
// Search, Weather and persisted locations keep using `locationSchema` unchanged.
export const cityDetailsSchema = locationSchema.extend({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export type CityDetails = z.infer<typeof cityDetailsSchema>;
