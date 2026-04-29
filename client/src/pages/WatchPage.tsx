import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  fetchVideo,
  listComments,
  mediaUrl,
  postComment,
  postProgress,
  registerVideoView,
  subscribe,
  subscriptionStatus,
  unsubscribe,
  voteVideo,
  type CommentDto,
  type VideoDto,
} from "@/api";
import { useAuth } from "@/auth/AuthContext";
import { formatDate, formatViewsLabel } from "@/util";
import styles from "./WatchPage.module.css";

export function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();
  const [video, setVideo] = useState<VideoDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [commentText, setCommentText] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [quality, setQuality] = useState<string>("source");
  const lastProgress = useRef(0);
  const vidRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void (async () => {
      try {
        const v = await fetchVideo(id);
        if (cancelled) return;
        setVideo(v);
        try {
          const viewCount = await registerVideoView(id);
          if (!cancelled) {
            setVideo((prev) => (prev && prev.id === id ? { ...prev, viewCount } : prev));
          }
        } catch {
          /* */
        }
        const st = await subscriptionStatus(v.userId);
        if (!cancelled) setSubscribed(st.subscribed);
        setComments(await listComments(id));
      } catch {
        if (!cancelled) setError("Видео не найдено");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const src = useMemo(() => {
    if (!video) return "";
    if (quality === "source") return mediaUrl(video.filename);
    const q = video.qualities?.find((x) => x.label === quality);
    return q ? mediaUrl(q.filename) : mediaUrl(video.filename);
  }, [video, quality]);

  const onTimeUpdate = useCallback(() => {
    const el = vidRef.current;
    if (!el || !token || !id) return;
    const t = el.currentTime;
    if (Math.abs(t - lastProgress.current) < 3) return;
    lastProgress.current = t;
    void postProgress(id, t);
  }, [id, token]);

  const sendComment = async () => {
    if (!id || !commentText.trim()) return;
    try {
      const c = await postComment(id, commentText.trim());
      setComments((prev) => [...prev, c]);
      setCommentText("");
    } catch {
      /* */
    }
  };

  const onVote = async (value: 1 | -1 | 0) => {
    if (!id || !token) return;
    try {
      const r = await voteVideo(id, value);
      setVideo((prev) =>
        prev
          ? {
              ...prev,
              likeCount: r.likeCount,
              dislikeCount: r.dislikeCount,
              userVote: r.userVote,
            }
          : prev
      );
    } catch {
      /* */
    }
  };

  const toggleSub = async () => {
    if (!video?.userId || !token || video.userId === user?.id) return;
    try {
      if (subscribed) {
        await unsubscribe(video.userId);
        setSubscribed(false);
      } else {
        await subscribe(video.userId);
        setSubscribed(true);
      }
    } catch {
      /* */
    }
  };

  if (error || !id) {
    return (
      <div className={styles.wrap}>
        <p className={styles.err}>{error ?? "Неверная ссылка"}</p>
        <Link to="/my" className={styles.back}>
          ← Мои видео
        </Link>
      </div>
    );
  }

  if (!video) {
    return (
      <div className={styles.wrap}>
        <p className={styles.muted}>Загрузка…</p>
      </div>
    );
  }

  const poster = video.thumbFilename ? mediaUrl(video.thumbFilename) : undefined;
  const isOwner = user?.id === video.userId;
  const canSub = token && !isOwner;

  return (
    <div className={styles.wrap}>
      <Link to="/my" className={styles.back}>
        ← Мои видео
      </Link>
      {video.qualities && video.qualities.length > 0 ? (
        <div className={styles.qualityRow}>
          <span className={styles.qualityLbl}>Качество:</span>
          <button
            type="button"
            className={quality === "source" ? styles.qActive : styles.qBtn}
            onClick={() => setQuality("source")}
          >
            Исходное
          </button>
          {video.qualities.map((q) => (
            <button
              key={q.label}
              type="button"
              className={quality === q.label ? styles.qActive : styles.qBtn}
              onClick={() => setQuality(q.label)}
            >
              {q.label}
            </button>
          ))}
        </div>
      ) : null}
      <video
        ref={vidRef}
        key={src}
        className={styles.player}
        controls
        playsInline
        preload="metadata"
        src={src}
        poster={poster}
        onTimeUpdate={onTimeUpdate}
      />
      <h1 className={styles.title}>{video.title}</h1>
      <p className={styles.meta}>
        {formatViewsLabel(video.viewCount ?? 0)} · {formatDate(video.createdAt)}
        {video.durationSeconds != null ? ` · ${Math.round(video.durationSeconds)} с` : ""}
        {video.authorDisplayName?.trim() ? (
          <>
            {" · "}
            <span className={styles.author}>{video.authorDisplayName.trim()}</span>
          </>
        ) : null}
      </p>
      <div className={styles.actions}>
        {token ? (
          <>
            <button
              type="button"
              className={video.userVote === 1 ? styles.voteOn : styles.vote}
              onClick={() => void onVote(video.userVote === 1 ? 0 : 1)}
            >
              👍 {video.likeCount}
            </button>
            <button
              type="button"
              className={video.userVote === -1 ? styles.voteOn : styles.vote}
              onClick={() => void onVote(video.userVote === -1 ? 0 : -1)}
            >
              👎 {video.dislikeCount}
            </button>
          </>
        ) : (
          <span className={styles.muted}>Войдите, чтобы голосовать</span>
        )}
        {canSub ? (
          <button type="button" className={styles.subBtn} onClick={() => void toggleSub()}>
            {subscribed ? "Отписаться" : "Подписаться"}
          </button>
        ) : null}
      </div>
      {video.tags?.length ? (
        <p className={styles.tags}>
          Теги:{" "}
          {video.tags.map((t) => (
            <span key={t} className={styles.tag}>
              {t}
            </span>
          ))}
        </p>
      ) : null}

      <section className={styles.comments} aria-label="Комментарии">
        <h2 className={styles.cHead}>Комментарии</h2>
        {token ? (
          <div className={styles.cForm}>
            <textarea
              className={styles.cArea}
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Написать комментарий…"
            />
            <button type="button" className={styles.cSend} onClick={() => void sendComment()}>
              Отправить
            </button>
          </div>
        ) : (
          <p className={styles.muted}>
            <Link to="/login">Войдите</Link>, чтобы комментировать.
          </p>
        )}
        <ul className={styles.cList}>
          {comments.map((c) => (
            <li key={c.id} className={styles.cItem}>
              <strong>{c.authorDisplayName}</strong>
              <span className={styles.cDate}>{c.created_at}</span>
              <p className={styles.cBody}>{c.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
