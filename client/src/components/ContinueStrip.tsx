import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { listContinue, mediaUrl, type ContinueItem } from "@/api";
import { useAuth } from "@/auth/AuthContext";
import styles from "./ContinueStrip.module.css";

export function ContinueStrip() {
  const { token } = useAuth();
  const [rows, setRows] = useState<ContinueItem[]>([]);

  useEffect(() => {
    if (!token) {
      setRows([]);
      return;
    }
    void (async () => {
      try {
        setRows(await listContinue());
      } catch {
        setRows([]);
      }
    })();
  }, [token]);

  if (!token || rows.length === 0) return null;

  return (
    <section className={styles.wrap} aria-label="Продолжить просмотр">
      <h2 className={styles.h}>Продолжить просмотр</h2>
      <ul className={styles.list}>
        {rows.map((r) => (
          <li key={r.id} className={styles.item}>
            <Link to={`/watch/${r.id}`} className={styles.link}>
              <div
                className={styles.thumb}
                style={
                  r.thumb_filename
                    ? { backgroundImage: `url(${mediaUrl(r.thumb_filename)})` }
                    : undefined
                }
              />
              <span className={styles.title}>{r.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
