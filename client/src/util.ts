export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const u = ["KB", "MB", "GB"] as const;
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
}

/** Компактное число просмотров для бейджа на превью. */
export function formatViewCount(n: number): string {
  const v = typeof n === "number" && n >= 0 ? n : 0;
  try {
    return new Intl.NumberFormat("ru", {
      notation: v >= 10_000 ? "compact" : "standard",
      compactDisplay: "short",
      maximumFractionDigits: 1,
    }).format(v);
  } catch {
    return String(v);
  }
}

/** Полная подпись «N просмотров» с плюрализацией по-русски. */
export function formatViewsLabel(n: number): string {
  const v = typeof n === "number" && n >= 0 ? Math.floor(n) : 0;
  const mod10 = v % 10;
  const mod100 = v % 100;
  let word: string;
  if (mod100 >= 11 && mod100 <= 14) word = "просмотров";
  else if (mod10 === 1) word = "просмотр";
  else if (mod10 >= 2 && mod10 <= 4) word = "просмотра";
  else word = "просмотров";
  return `${v.toLocaleString("ru")} ${word}`;
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ru", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
