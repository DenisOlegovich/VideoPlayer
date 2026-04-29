import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { VideoDto } from "@/api";
import { VideoGrid } from "@/components/VideoGrid";
import styles from "./FeedPage.module.css";

type PlaylistDetail = {
  id: string;
  user_id: string;
  title: string;
  items: {
    id: string;
    title: string;
    filename: string;
    thumb_filename: string | null;
    view_count: number;
    created_at: string;
    position: number;
  }[];
};

export function PlaylistDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<PlaylistDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void (async () => {
      try {
        const r = await fetch(`/api/playlists/${id}`);
        if (!r.ok) throw new Error();
        setData((await r.json()) as PlaylistDetail);
      } catch {
        setErr("Плейлист не найден");
      }
    })();
  }, [id]);

  if (err || !data) {
    return (
      <>
        <p className={styles.error}>{err ?? "Загрузка…"}</p>
        <Link to="/playlists" className={styles.inlineLink}>
          ← К плейлистам
        </Link>
      </>
    );
  }

  const videos: VideoDto[] = data.items.map((it) => ({
    id: it.id,
    userId: data.user_id,
    title: it.title,
    filename: it.filename,
    mimeType: "video/mp4",
    sizeBytes: 0,
    durationSeconds: null,
    thumbFilename: it.thumb_filename ?? undefined,
    viewCount: it.view_count,
    createdAt: it.created_at,
    authorDisplayName: "",
    likeCount: 0,
    dislikeCount: 0,
    userVote: null,
    tags: [],
    qualities: [],
  }));

  return (
    <>
      <Link to="/playlists" className={styles.inlineLink}>
        ← Все плейлисты
      </Link>
      <h1 className={styles.pageTitle}>{data.title}</h1>
      <VideoGrid videos={videos} showDelete={false} />
    </>
  );
}
