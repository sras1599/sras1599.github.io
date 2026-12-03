const recommendationCategories = ["books", "film-and-tv", "music"] as const;
export type LibraryRecommendationCategory = (typeof recommendationCategories)[number];

export function isLibraryRecommendationCategory(slug: string): slug is LibraryRecommendationCategory {
  return recommendationCategories.some((category) => category === slug);
}

export function getLibraryRecommendationConnection() {
  const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!supabaseUrl || !publishableKey) return undefined;

  const endpoint = new URL("/rest/v1/library_recommendations", supabaseUrl);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
    throw new Error("PUBLIC_SUPABASE_URL must be an HTTPS project URL without credentials.");
  }
  if (!publishableKey.startsWith("sb_publishable_")) {
    throw new Error("PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key.");
  }

  return { endpoint: endpoint.href, publishableKey };
}
