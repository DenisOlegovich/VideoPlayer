/** Должен совпадать с `client/src/videoCategories.ts` (слаги). */
export const VIDEO_CATEGORY_SLUGS = [
  "категория1",
  "категория2",
  "категория3",
  "категория4",
  "категория5",
  "категория6",
  "категория7",
  "категория8",
] as const;

export const VIDEO_CATEGORY_SLUG_SET = new Set<string>(VIDEO_CATEGORY_SLUGS);

export function tagsIncludeKnownCategory(tags: string[]): boolean {
  return tags.some((t) => VIDEO_CATEGORY_SLUG_SET.has(t));
}
