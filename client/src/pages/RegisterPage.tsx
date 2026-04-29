import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import styles from "./AuthPage.module.css";

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await register(email, password, displayName || email.split("@")[0] || "Пользователь");
      nav("/my");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Ошибка регистрации");
    }
  };

  return (
    <div className={styles.shell}>
      <form className={styles.card} onSubmit={submit}>
        <h1 className={styles.title}>Регистрация</h1>
        {err ? <p className={styles.err}>{err}</p> : null}
        <label className={styles.lbl}>
          Имя на сайте
          <input
            className={styles.input}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Как вас показывать"
          />
        </label>
        <label className={styles.lbl}>
          Email
          <input
            className={styles.input}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label className={styles.lbl}>
          Пароль (мин. 6 символов)
          <input
            className={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
          />
        </label>
        <button type="submit" className={styles.btn}>
          Создать аккаунт
        </button>
        <p className={styles.footer}>
          Уже есть аккаунт? <Link to="/login">Вход</Link>
        </p>
      </form>
    </div>
  );
}
