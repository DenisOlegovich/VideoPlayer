import { useEffect, useRef, useState } from "react";
import styles from "./VideoFramePeek.module.css";

type Props = { src: string; className?: string };

/** Показывает кадр из удалённого ролика (без сохранённого jpg-превью). */
export function VideoFramePeek({ src, className }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    setFailed(false);

    const onMeta = () => {
      try {
        const d = v.duration;
        if (d && Number.isFinite(d) && d > 0) {
          v.currentTime = Math.min(Math.max(0.05, d * 0.12), Math.max(0.05, d - 0.05));
        } else {
          v.currentTime = 0;
        }
      } catch {
        setFailed(true);
      }
    };

    const onErr = () => setFailed(true);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("error", onErr);
    return () => {
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("error", onErr);
    };
  }, [src]);

  if (failed) {
    return <div className={`${styles.fallback} ${className ?? ""}`} aria-hidden />;
  }

  return (
    <video
      key={src}
      ref={ref}
      src={src}
      muted
      playsInline
      preload="metadata"
      className={`${styles.video} ${className ?? ""}`}
      aria-hidden
    />
  );
}
