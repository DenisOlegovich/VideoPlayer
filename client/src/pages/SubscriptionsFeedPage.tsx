import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listVideos, type VideoDto } from "@/api";
import { useAuth } from "@/auth/AuthContext";
import { VideoGrid } from "@/components/VideoGrid";
import styles from "./FeedPage.module.css";

export function SubscriptionsFeedPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<VideoDto[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setItems([]);
      return;
    }
    void (async () => {
      try {
        const data = await listVideos({ feed: "subscriptions", limit: 40, offset: 0 });
        setItems(data.items);
      } catch {
        setErr("Не удалось загрузить ленту");
      }
    })();
  }, [token]);

  if (!token) {
    return (
      <p className={styles.lead}>
        <Link to="/login" className={styles.inlineLink}>
          Войдите
        </Link>
        , чтобы видеть видео каналов, на которые вы подписаны.
      </p>
    );
  }

  return (
    <>
      <h1 className={styles.pageTitle}>Лента подписок</h1>
      <p className={styles.lead}>Свежие ролики с каналов, на которые вы подписаны.</p>
      {err ? <p className={styles.error}>{err}</p> : null}
      <VideoGrid videos={items} showDelete={false} />
    </>
  );
}
