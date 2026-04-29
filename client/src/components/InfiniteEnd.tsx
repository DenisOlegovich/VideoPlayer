import { useEffect, useRef } from "react";

type Props = { hasMore: boolean; loading: boolean; onLoadMore: () => void };

export function InfiniteEnd({ hasMore, loading, onLoadMore }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loading) onLoadMore();
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, onLoadMore]);

  return <div ref={ref} style={{ height: 24 }} aria-hidden />;
}
