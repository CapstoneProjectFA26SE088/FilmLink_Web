import { cache } from "react";
import { z } from "zod";
import {
  CatalogItemSchema,
  ConsignmentListingDetailSchema,
  ConsignmentListingPageSchema,
  FilmLabSchema,
  FilmLabSummaryPageSchema,
} from "@/lib/api-schemas";
import { apiUrl } from "@/lib/server/auth-bff";

const CatalogListSchema = z.array(CatalogItemSchema);

async function fetchPublicJson<T>(
  path: string,
  schema: z.ZodType<T>,
  search?: Record<string, string | number | null | undefined>,
): Promise<T | null> {
  try {
    const target = apiUrl(path.startsWith("/") ? path : `/api/v1/${path}`);
    if (search) {
      for (const [key, value] of Object.entries(search)) {
        if (value !== null && value !== undefined && value !== "") {
          target.searchParams.set(key, String(value));
        }
      }
    }
    const response = await fetch(target, {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const raw: unknown = await response.json();
    const parsed = schema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const getPublicFilmCatalogs = cache(async () => {
  const [formats, processes, serviceTypes] = await Promise.all([
    fetchPublicJson("film-formats", CatalogListSchema),
    fetchPublicJson("film-processes", CatalogListSchema),
    fetchPublicJson("service-types", CatalogListSchema),
  ]);
  return {
    formats: formats ?? [],
    processes: processes ?? [],
    serviceTypes: serviceTypes ?? [],
  };
});

export const getPublicFilmLabs = cache(
  async (params: Record<string, string | number | null | undefined> = {}) => {
    return fetchPublicJson("public/film-labs", FilmLabSummaryPageSchema, params);
  },
);

export const getPublicFilmLab = cache(async (id: number) => {
  if (!Number.isInteger(id) || id <= 0) return null;
  return fetchPublicJson(`public/film-labs/${id}`, FilmLabSchema);
});

export const getPublicConsignmentListings = cache(
  async (params: Record<string, string | number | null | undefined> = {}) => {
    return fetchPublicJson("public/consignment-listings", ConsignmentListingPageSchema, params);
  },
);

export const getPublicConsignmentListing = cache(async (id: number) => {
  if (!Number.isInteger(id) || id <= 0) return null;
  return fetchPublicJson(`public/consignment-listings/${id}`, ConsignmentListingDetailSchema);
});
