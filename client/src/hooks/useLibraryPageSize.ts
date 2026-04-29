import { useEffect, useState } from "react";

/** Совпадает с брейкпоинтом шапки/сетки (узкий экран ≤720px). */
const MOBILE_MQ = "(max-width: 720px)";

export const LIBRARY_PAGE_DESKTOP = 20;
export const LIBRARY_PAGE_MOBILE = 10;

function readPageSize(): number {
  if (typeof window === "undefined") return LIBRARY_PAGE_DESKTOP;
  return window.matchMedia(MOBILE_MQ).matches ? LIBRARY_PAGE_MOBILE : LIBRARY_PAGE_DESKTOP;
}

/** Лимит роликов на одну «страницу» API: 20 на десктопе, 10 на узком экране. */
export function useLibraryPageSize(): number {
  const [size, setSize] = useState(readPageSize);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const apply = () => setSize(mq.matches ? LIBRARY_PAGE_MOBILE : LIBRARY_PAGE_DESKTOP);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return size;
}
