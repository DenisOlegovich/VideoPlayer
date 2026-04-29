import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { deleteVideo, listVideos, type ListVideosParams, type VideoDto } from "@/api";
import { useAuth } from "@/auth/AuthContext";
import { useLibraryPageSize } from "@/hooks/useLibraryPageSize";
import type { LibraryFilters } from "@/libraryFilters";

type Ctx = {
  items: VideoDto[];
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
  setPage: (p: number) => void;
  loading: boolean;
  err: string | null;
  load: () => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

const VideoLibraryContext = createContext<Ctx | null>(null);

export function VideoLibraryProvider({
  filters,
  children,
}: {
  filters: LibraryFilters;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const { token } = useAuth();
  const pageSize = useLibraryPageSize();
  const isMy = pathname === "/my" || pathname.endsWith("/my");
  const skipMyFetch = isMy && !token;
  const [items, setItems] = useState<VideoDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const filterKeyRef = useRef("");
  const pageSizeRef = useRef(pageSize);

  const buildParams = useCallback(
    (offset: number): ListVideosParams => ({
      offset,
      limit: pageSize,
      q: filters.searchQuery.trim() || undefined,
      sort: filters.sort,
      tags: filters.tagsInput.trim() || undefined,
      mine: isMy && Boolean(token),
    }),
    [filters, isMy, token, pageSize]
  );

  const filterKey = useMemo(
    () =>
      [
        filters.searchQuery,
        filters.sort,
        filters.tagsInput,
        isMy ? (token ? "my" : "my-guest") : "all",
        token ?? "",
        pageSize,
      ].join("|"),
    [filters, isMy, token, pageSize]
  );

  const totalPages = useMemo(
    () => (total <= 0 ? 0 : Math.ceil(total / pageSize)),
    [total, pageSize]
  );

  useEffect(() => {
    let cancelled = false;
    const fkChanged = filterKeyRef.current !== filterKey;
    const psChanged = pageSizeRef.current !== pageSize;
    if (fkChanged || psChanged) {
      filterKeyRef.current = filterKey;
      pageSizeRef.current = pageSize;
      if (page !== 1) {
        setPage(1);
        return;
      }
    }

    if (skipMyFetch) {
      setLoading(false);
      setErr(null);
      setItems([]);
      setTotal(0);
    } else {
      void (async () => {
        setLoading(true);
        setErr(null);
        try {
          const offset = (page - 1) * pageSize;
          const data = await listVideos(buildParams(offset));
          if (cancelled) return;
          setItems(data.items);
          setTotal(data.total);
          const tp = data.total <= 0 ? 0 : Math.ceil(data.total / pageSize);
          if (tp > 0 && page > tp) {
            setPage(tp);
          }
        } catch {
          if (!cancelled) setErr("Не удалось загрузить список. Проверьте сервер и вход.");
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [page, filterKey, pageSize, buildParams, skipMyFetch]);

  const load = useCallback(async () => {
    if (skipMyFetch) {
      setItems([]);
      setTotal(0);
      return;
    }
    if (page === 1) {
      setErr(null);
      setLoading(true);
      try {
        const data = await listVideos(buildParams(0));
        setItems(data.items);
        setTotal(data.total);
      } catch {
        setErr("Не удалось загрузить список. Проверьте сервер и вход.");
      } finally {
        setLoading(false);
      }
    } else {
      setPage(1);
    }
  }, [page, buildParams, skipMyFetch]);

  const setPageSafe = useCallback(
    (p: number) => {
      const next = Math.max(1, Math.min(p, Math.max(1, totalPages)));
      setPage(next);
    },
    [totalPages]
  );

  const onDelete = useCallback(
    async (id: string) => {
      if (!confirm("Удалить это видео?")) return;
      try {
        await deleteVideo(id);
        const nextItems = items.filter((v) => v.id !== id);
        setItems(nextItems);
        setTotal((t) => Math.max(0, t - 1));
        if (nextItems.length === 0 && page > 1) {
          setPage((p) => Math.max(1, p - 1));
        }
      } catch {
        setErr("Не удалось удалить");
      }
    },
    [items, page]
  );

  const value = useMemo(
    () => ({
      items,
      total,
      totalPages,
      page,
      pageSize,
      setPage: setPageSafe,
      loading,
      err,
      load,
      onDelete,
    }),
    [items, total, totalPages, page, pageSize, setPageSafe, loading, err, load, onDelete]
  );

  return <VideoLibraryContext.Provider value={value}>{children}</VideoLibraryContext.Provider>;
}

export function useVideoLibrary(): Ctx {
  const x = useContext(VideoLibraryContext);
  if (!x) throw new Error("useVideoLibrary requires provider");
  return x;
}
