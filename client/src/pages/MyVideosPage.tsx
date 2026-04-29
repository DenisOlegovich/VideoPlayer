import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ContinueStrip } from "@/components/ContinueStrip";
import { InfiniteEnd } from "@/components/InfiniteEnd";
import { UploadPanel } from "@/components/UploadPanel";
import { VideoGrid } from "@/components/VideoGrid";
import { useAuth } from "@/auth/AuthContext";
import { useVideoLibrary } from "@/context/VideoLibraryContext";
import styles from "./FeedPage.module.css";

export function MyVideosPage() {
  const { user, token } = useAuth();
  const { items, loading, err, load, loadMore, hasMore, onDelete } = useVideoLibrary();
  const [uploadCount, setUploadCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (location.hash !== "#upload") return;
    const el = document.getElementById("upload");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash, location.pathname]);

  return (
    <>
      <h1 className={styles.pageTitle}>Мои видео</h1>
      <p className={styles.lead}>
        {!token ? (
          <>
            <Link to="/login" className={styles.inlineLink}>
              Войдите
            </Link>
            , чтобы видеть свои ролики и загружать новые. Или откройте{" "}
            <Link to="/" className={styles.inlineLink}>
              Рекомендуемое
            </Link>
            .
          </>
        ) : (
          <>
            Загрузка и удаление только ваших файлов. Также в{" "}
            <Link to="/" className={styles.inlineLink}>
              Рекомендуемое
            </Link>
            .
          </>
        )}
      </p>
      <ContinueStrip />
      {token ? (
        <UploadPanel
          onUploaded={() => {
            setUploadCount((c) => c + 1);
            void load(true);
          }}
        />
      ) : (
        <p className={styles.hint}>
          <Link to="/login" className={styles.inlineLink}>
            Вход
          </Link>{" "}
          нужен для загрузки.
        </p>
      )}
      {uploadCount > 0 ? (
        <p className={styles.hint}>Успешных загрузок за сессию: {uploadCount}</p>
      ) : null}
      {err ? <p className={styles.error}>{err}</p> : null}
      {loading && items.length === 0 ? (
        <p className={styles.loading}>Загрузка…</p>
      ) : (
        <>
          <VideoGrid videos={items} onDelete={onDelete} showDelete={Boolean(token && user)} />
          <InfiniteEnd hasMore={hasMore} loading={loading} onLoadMore={() => void loadMore()} />
        </>
      )}
    </>
  );
}
