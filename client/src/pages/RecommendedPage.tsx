import { ContinueStrip } from "@/components/ContinueStrip";
import { InfiniteEnd } from "@/components/InfiniteEnd";
import { VideoGrid } from "@/components/VideoGrid";
import { useVideoLibrary } from "@/context/VideoLibraryContext";
import styles from "./FeedPage.module.css";

export function RecommendedPage() {
  const { items, loading, err, loadMore, hasMore } = useVideoLibrary();

  return (
    <>
      <h1 className={styles.pageTitle}>Рекомендуемое</h1>
      <ContinueStrip />
      {err ? <p className={styles.error}>{err}</p> : null}
      {loading && items.length === 0 ? (
        <p className={styles.loading}>Загрузка…</p>
      ) : (
        <>
          <VideoGrid videos={items} showDelete={false} />
          <InfiniteEnd hasMore={hasMore} loading={loading} onLoadMore={() => void loadMore()} />
        </>
      )}
    </>
  );
}
