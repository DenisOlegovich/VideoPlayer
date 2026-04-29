import { useCallback, useState } from "react";
import { uploadVideo } from "@/api";
import { captureVideoFrameJpeg } from "@/captureVideoThumb";
import styles from "./UploadPanel.module.css";

type Props = { onUploaded: () => void };

export function UploadPanel({ onUploaded }: Props) {
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (file: File) => {
      setError(null);
      if (!title.trim()) {
        setError("Укажите название видео");
        return;
      }
      setBusy(true);
      try {
        const thumb = await captureVideoFrameJpeg(file);
        await uploadVideo(file, title, thumb, tags);
        setTitle("");
        setTags("");
        onUploaded();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки");
      } finally {
        setBusy(false);
      }
    },
    [title, tags, onUploaded]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const f = e.dataTransfer.files[0];
      if (f?.type.startsWith("video/")) void send(f);
      else setError("Выберите видеофайл");
    },
    [send]
  );

  const onPick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (f) void send(f);
    },
    [send]
  );

  return (
    <section id="upload" className={styles.section} aria-label="Загрузка видео">
      <h2 className={styles.heading}>
        <span className={styles.headingBar} aria-hidden />
        Загрузить видео
      </h2>
      <input
        className={styles.title}
        type="text"
        placeholder="Название ролика *"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={busy}
        required
        maxLength={200}
        aria-required
      />
      <input
        className={styles.title}
        type="text"
        placeholder="Теги через запятую (необязательно)"
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        disabled={busy}
      />
      <label
        className={`${styles.drop} ${drag ? styles.dropActive : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
      >
        <input
          type="file"
          accept="video/*"
          className={styles.file}
          onChange={onPick}
          disabled={busy}
        />
        <span className={styles.dropText}>
          {busy ? "Загрузка…" : "Перетащите файл сюда или нажмите для выбора"}
        </span>
        <span className={styles.hint}>До 500 МБ · только видео</span>
      </label>
      {error ? <p className={styles.error}>{error}</p> : null}
    </section>
  );
}
