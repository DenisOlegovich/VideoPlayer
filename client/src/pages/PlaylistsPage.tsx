import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createPlaylist, listMyPlaylists, type PlaylistSummary } from "@/api";
import { useAuth } from "@/auth/AuthContext";
import styles from "./FeedPage.module.css";
import pl from "./PlaylistsPage.module.css";

export function PlaylistsPage() {
  const { token } = useAuth();
  const [rows, setRows] = useState<PlaylistSummary[]>([]);
  const [title, setTitle] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    if (!token) return;
    try {
      setRows(await listMyPlaylists());
    } catch {
      setErr("Ошибка загрузки");
    }
  };

  useEffect(() => {
    void load();
  }, [token]);

  const add = async () => {
    if (!title.trim()) return;
    try {
      await createPlaylist(title.trim());
      setTitle("");
      await load();
    } catch {
      setErr("Не удалось создать");
    }
  };

  if (!token) {
    return (
      <p className={styles.lead}>
        <Link to="/login" className={styles.inlineLink}>
          Войдите
        </Link>
        , чтобы управлять плейлистами.
      </p>
    );
  }

  return (
    <>
      <h1 className={styles.pageTitle}>Плейлисты</h1>
      <div className={pl.create}>
        <input
          className={pl.input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Название нового плейлиста"
        />
        <button type="button" className={pl.btn} onClick={() => void add()}>
          Создать
        </button>
      </div>
      {err ? <p className={styles.error}>{err}</p> : null}
      <ul className={pl.list}>
        {rows.map((p) => (
          <li key={p.id} className={pl.item}>
            <Link to={`/playlists/${p.id}`} className={pl.link}>
              {p.title}
            </Link>
            <span className={pl.meta}>{p.videoCount} видео</span>
          </li>
        ))}
      </ul>
    </>
  );
}
