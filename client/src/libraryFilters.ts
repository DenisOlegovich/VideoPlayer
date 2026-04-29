export type LibraryFilters = {
  /** Применяется к API (обновляется по кнопке «Найти») */
  searchQuery: string;
  sort: string;
  tagsInput: string;
};

export const defaultLibraryFilters = (): LibraryFilters => ({
  searchQuery: "",
  sort: "newest",
  tagsInput: "",
});
