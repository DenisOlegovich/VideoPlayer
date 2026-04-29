import { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Heading, Text } from "@chakra-ui/react";
import { listVideos, type VideoDto } from "@/api";
import { useAuth } from "@/auth/AuthContext";
import { PagePagination } from "@/components/PagePagination";
import { VideoGrid } from "@/components/VideoGrid";
import { RouterBox } from "@/components/RouterBox";
import { useLibraryPageSize } from "@/hooks/useLibraryPageSize";
import { C } from "@/theme/colors";

export function SubscriptionsFeedPage() {
  const { token } = useAuth();
  const pageSize = useLibraryPageSize();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<VideoDto[]>([]);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const totalPages = useMemo(
    () => (total <= 0 ? 0 : Math.ceil(total / pageSize)),
    [total, pageSize]
  );

  const setPageSafe = useCallback(
    (p: number) => {
      const max = Math.max(1, totalPages || 1);
      setPage(Math.min(Math.max(1, p), max));
    },
    [totalPages]
  );

  useEffect(() => {
    setPage(1);
  }, [token, pageSize]);

  useEffect(() => {
    if (!token) {
      setItems([]);
      setTotal(0);
      return;
    }
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setErr(null);
      try {
        const data = await listVideos({
          feed: "subscriptions",
          limit: pageSize,
          offset: (page - 1) * pageSize,
        });
        if (cancelled) return;
        setItems(data.items);
        setTotal(data.total);
        const tp = data.total <= 0 ? 0 : Math.ceil(data.total / pageSize);
        if (tp > 0 && page > tp) setPage(tp);
      } catch {
        if (!cancelled) setErr("Не удалось загрузить ленту");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, page, pageSize]);

  if (!token) {
    return (
      <Text mb={5} fontSize="0.875rem" color={C.muted} maxW="640px">
        <RouterBox to="/login" color={C.orange} fontWeight={600} textDecoration="underline" textUnderlineOffset="2px" _hover={{ color: C.orangeHover }}>
          Войдите
        </RouterBox>
        , чтобы видеть видео каналов, на которые вы подписаны.
      </Text>
    );
  }

  return (
    <>
      <Heading as="h1" size="lg" mb={5} display="flex" alignItems="center" gap={2} color={C.text}>
        <Box w="4px" h="1.1em" bg={C.orange} borderRadius="2px" aria-hidden />
        Лента подписок
      </Heading>
      <Text mb={5} fontSize="0.875rem" color={C.muted} maxW="640px">
        Свежие ролики с каналов, на которые вы подписаны.
      </Text>
      {err ? (
        <Text color={C.danger} mb={4} fontSize="0.875rem">
          {err}
        </Text>
      ) : null}
      {loading && items.length === 0 ? (
        <Text color={C.muted} fontSize="0.875rem">
          Загрузка…
        </Text>
      ) : (
        <>
          <VideoGrid videos={items} showDelete={false} />
          <PagePagination page={page} totalPages={totalPages} onPage={setPageSafe} loading={loading} />
        </>
      )}
    </>
  );
}
