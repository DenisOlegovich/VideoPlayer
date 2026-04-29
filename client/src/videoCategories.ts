/** Слаг — в БД и в API фильтра `tags` (нижний регистр). Подпись — для UI. */
export type VideoCategory = { slug: string; label: string };

export const VIDEO_CATEGORIES: VideoCategory[] = [
  { slug: "категория1", label: "Категория 1" },
  { slug: "категория2", label: "Категория 2" },
  { slug: "категория3", label: "Категория 3" },
  { slug: "категория4", label: "Категория 4" },
  { slug: "категория5", label: "Категория 5" },
  { slug: "категория6", label: "Категория 6" },
  { slug: "категория7", label: "Категория 7" },
  { slug: "категория8", label: "Категория 8" },
];

export const VIDEO_CATEGORY_SLUG_SET = new Set(VIDEO_CATEGORIES.map((c) => c.slug));

/** Как на сервере: теги через запятую или точку с запятой, до 20 шт. */
export function parseTagsInput(raw: string): string[] {
  if (!raw.trim()) return [];
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20);
}

/** Хотя бы один тег из списка категорий (как на сервере). */
export function tagsIncludeKnownCategory(tags: string[]): boolean {
  return tags.some((t) => VIDEO_CATEGORY_SLUG_SET.has(t));
}
