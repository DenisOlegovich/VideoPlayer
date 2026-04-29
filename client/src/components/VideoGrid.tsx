import { Link } from "react-router-dom";
import type { VideoDto } from "@/api";
import { mediaUrl } from "@/api";
import { VideoFramePeek } from "@/components/VideoFramePeek";
import { formatDate, formatViewCount } from "@/util";
import styles from "./VideoGrid.module.css";

type Props = {
  videos: VideoDto[];
  onDelete?: (id: string) => void;
  showDelete?: boolean;
};

export function VideoGrid({ videos, onDelete, showDelete = true }: Props) {
  if (videos.length === 0) {
    return (
      <p className={styles.empty}>
        Нет роликов по запросу или библиотека пуста.{" "}
        <Link to="/my#upload" className={styles.emptyLink}>
          Загрузить видео
        </Link>
      </p>
    );
  }

  return (
    <ul className={styles.grid}>
      {videos.map((v) => (
        <li key={v.id} className={styles.card}>
          <Link to={`/watch/${v.id}`} className={styles.thumbWrap} aria-label={v.title}>
            <div className={styles.thumb}>
              {v.thumbFilename ? (
                <img
                  src={mediaUrl(v.thumbFilename)}
                  alt=""
                  className={styles.thumbMedia}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <VideoFramePeek src={mediaUrl(v.filename)} className={styles.thumbMedia} />
              )}
              <div className={styles.thumbTint} aria-hidden />
              <div className={styles.play} aria-hidden />
              <span className={styles.badge}>{formatViewCount(v.viewCount ?? 0)}</span>
            </div>
          </Link>
          <div className={styles.meta}>
            <Link to={`/watch/${v.id}`} className={styles.title}>
              {v.title}
            </Link>
            <div className={styles.sub}>
              {v.authorDisplayName?.trim() ? (
                <span className={styles.author}>{v.authorDisplayName.trim()}</span>
              ) : null}
              {v.authorDisplayName?.trim() && v.tags?.length ? (
                <span className={styles.dot} aria-hidden />
              ) : null}
              {v.tags?.length ? (
                <span className={styles.tags}>{v.tags.slice(0, 3).join(" · ")}</span>
              ) : null}
              {v.authorDisplayName?.trim() || v.tags?.length ? (
                <span className={styles.dot} aria-hidden />
              ) : null}
              <span>{formatDate(v.createdAt)}</span>
            </div>
            {showDelete && onDelete ? (
              <button
                type="button"
                className={styles.delete}
                onClick={() => onDelete(v.id)}
              >
                Удалить
              </button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
