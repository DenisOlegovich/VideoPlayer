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
import type { LibraryFilters } from "@/libraryFilters";

const PAGE = 20;

type Ctx = {
  items: VideoDto[];
  total: number;
  hasMore: boolean;
  loading: boolean;
  err: string | null;
  load: (reset?: boolean) => Promise<void>;
  loadMore: () => Promise<void>;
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
  const { user } = useAuth();
  const isMy = pathname === "/my" || pathname.endsWith("/my");
  const [items, setItems] = useState<VideoDto[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const nextOffsetRef = useRef(0);
  const loadingRef = useRef(false);

  const buildParams = useCallback(
    (offset: number): ListVideosParams => ({
      offset,
      limit: PAGE,
      q: filters.searchQuery.trim() || undefined,
      sort: filters.sort,
      tags: filters.tagsInput.trim() || undefined,
      channelId: isMy && user ? user.id : undefined,
    }),
    [filters, isMy, user]
  );

  const filterKey = useMemo(
    () =>
      [
        filters.searchQuery,
        filters.sort,
        filters.tagsInput,
        isMy ? "my" : "all",
        user?.id ?? "",
      ].join("|"),
    [filters, isMy, user?.id]
  );

  const fetchPage = useCallback(
    async (offset: number, append: boolean) => {
      const data = await listVideos(buildParams(offset));
      if (append) {
        setItems((prev) => [...prev, ...data.items]);
        nextOffsetRef.current += data.items.length;
      } else {
        setItems(data.items);
        nextOffsetRef.current = data.items.length;
      }
      setTotal(data.total);
      setHasMore(data.hasMore);
    },
    [buildParams]
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      loadingRef.current = true;
      setErr(null);
      setLoading(true);
      try {
        nextOffsetRef.current = 0;
        const data = await listVideos(buildParams(0));
        if (cancelled) return;
        setItems(data.items);
        nextOffsetRef.current = data.items.length;
        setTotal(data.total);
        setHasMore(data.hasMore);
      } catch {
        if (!cancelled) setErr("Не удалось загрузить список. Проверьте сервер и вход.");
      } finally {
        if (!cancelled) {
          setLoading(false);
          loadingRef.current = false;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filterKey, buildParams]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      await fetchPage(nextOffsetRef.current, true);
    } catch {
      setErr("Ошибка подгрузки");
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  }, [fetchPage, hasMore]);

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setErr(null);
    setLoading(true);
    try {
      nextOffsetRef.current = 0;
      await fetchPage(0, false);
    } catch {
      setErr("Не удалось загрузить список. Проверьте сервер и вход.");
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  }, [fetchPage]);

  const onDelete = useCallback(async (id: string) => {
    if (!confirm("Удалить это видео?")) return;
    try {
      await deleteVideo(id);
      setItems((prev) => prev.filter((v) => v.id !== id));
      setTotal((t) => Math.max(0, t - 1));
    } catch {
      setErr("Не удалось удалить");
    }
  }, []);

  const value = useMemo(
    () => ({ items, total, hasMore, loading, err, load, loadMore, onDelete }),
    [items, total, hasMore, loading, err, load, loadMore, onDelete]
  );

  return <VideoLibraryContext.Provider value={value}>{children}</VideoLibraryContext.Provider>;
}

export function useVideoLibrary(): Ctx {
  const x = useContext(VideoLibraryContext);
  if (!x) throw new Error("useVideoLibrary requires provider");
  return x;
}
