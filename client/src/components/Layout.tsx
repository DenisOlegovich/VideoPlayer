import { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { listNotifications, markAllNotificationsRead, markNotificationRead, type NotificationDto } from "@/api";
import { defaultLibraryFilters, type LibraryFilters } from "@/libraryFilters";
import styles from "./Layout.module.css";

export type AppOutletContext = {
  libraryFilters: LibraryFilters;
  setLibraryFilters: React.Dispatch<React.SetStateAction<LibraryFilters>>;
};

export function Layout() {
  const [localSearch, setLocalSearch] = useState("");
  const [libraryFilters, setLibraryFilters] = useState<LibraryFilters>(defaultLibraryFilters);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationDto[]>([]);
  const loc = useLocation();
  const showFilters = loc.pathname === "/" || loc.pathname === "/my";
  const { user, logout, token } = useAuth();

  const ctx = useMemo<AppOutletContext>(
    () => ({
      libraryFilters,
      setLibraryFilters,
    }),
    [libraryFilters]
  );

  const applySearch = () => {
    setLibraryFilters((f) => ({ ...f, searchQuery: localSearch.trim() }));
  };

  const openNotifs = async () => {
    setNotifOpen((o) => !o);
    if (!token) return;
    try {
      setNotifs(await listNotifications());
    } catch {
      setNotifs([]);
    }
  };

  const readOne = async (id: string) => {
    await markNotificationRead(id);
    setNotifs((n) => n.map((x) => (x.id === id ? { ...x, read_at: new Date().toISOString() } : x)));
  };

  const readAll = async () => {
    await markAllNotificationsRead();
    setNotifs((n) => n.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })));
  };

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.topInner}>
          <Link to="/" className={styles.logo} aria-label="На главную">
            <span className={styles.logoMain}>Denis</span>
            <span className={styles.logoAccent}>Hub</span>
          </Link>

          <div className={styles.searchWrap}>
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Поиск по названию…"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applySearch()}
              aria-label="Поиск"
              autoComplete="off"
            />
            <button type="button" className={styles.searchBtn} onClick={applySearch} aria-label="Найти">
              Найти
            </button>
          </div>

          <div className={styles.topRight}>
            {token ? (
              <button type="button" className={styles.iconBtn} onClick={openNotifs} aria-label="Уведомления">
                🔔
                {notifs.some((n) => !n.read_at) ? <span className={styles.dotBadge} /> : null}
              </button>
            ) : null}
            {user ? (
              <>
                <span className={styles.userName}>{user.displayName}</span>
                <button type="button" className={styles.linkBtn} onClick={() => void logout()}>
                  Выйти
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className={styles.linkBtn}>
                  Вход
                </Link>
                <Link to="/register" className={styles.linkBtn}>
                  Регистрация
                </Link>
              </>
            )}
            <Link to="/my#upload" className={styles.uploadCta}>
              Загрузить
            </Link>
          </div>
        </div>
        {notifOpen && token ? (
          <div className={styles.notifPanel}>
            <div className={styles.notifHead}>
              <span>Уведомления</span>
              <button type="button" className={styles.linkBtn} onClick={() => void readAll()}>
                Прочитать все
              </button>
            </div>
            <ul className={styles.notifList}>
              {notifs.length === 0 ? (
                <li className={styles.notifEmpty}>Пока пусто</li>
              ) : (
                notifs.map((n) => (
                  <li key={n.id} className={styles.notifItem}>
                    <button
                      type="button"
                      className={styles.notifRow}
                      onClick={() => {
                        if (!n.read_at) void readOne(n.id);
                      }}
                    >
                      <strong>{n.title}</strong>
                      {n.body ? <span className={styles.notifBody}>{n.body}</span> : null}
                      <span className={styles.notifTime}>{n.created_at}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}
      </header>

      <nav className={styles.subNav} aria-label="Разделы">
        <div className={styles.subNavInner}>
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
            }
          >
            Рекомендуемое
          </NavLink>
          <span className={styles.navSep} aria-hidden />
          <NavLink
            to="/my"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
            }
          >
            Мои видео
          </NavLink>
          <span className={styles.navSep} aria-hidden />
          <NavLink
            to="/feed"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
            }
          >
            Подписки
          </NavLink>
          <span className={styles.navSep} aria-hidden />
          <NavLink
            to="/playlists"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ""}`
            }
          >
            Плейлисты
          </NavLink>
        </div>
      </nav>

      {showFilters ? (
      <div className={styles.filterBar}>
        <div className={styles.filterInner}>
          <label className={styles.filterLbl}>
            Сортировка
            <select
              className={styles.filterSelect}
              value={libraryFilters.sort}
              onChange={(e) => setLibraryFilters((f) => ({ ...f, sort: e.target.value }))}
            >
              <option value="newest">Сначала новые</option>
              <option value="oldest">Сначала старые</option>
              <option value="popular">По просмотрам</option>
              <option value="title">По названию</option>
            </select>
          </label>
          <label className={styles.filterLbl}>
            Теги (через запятую)
            <input
              className={styles.filterInput}
              value={libraryFilters.tagsInput}
              onChange={(e) => setLibraryFilters((f) => ({ ...f, tagsInput: e.target.value }))}
              placeholder="музыка, игры…"
            />
          </label>
          <button
            type="button"
            className={styles.filterReset}
            onClick={() => {
              setLibraryFilters(defaultLibraryFilters());
              setLocalSearch("");
            }}
          >
            Сброс
          </button>
        </div>
      </div>
      ) : null}

      <main className={styles.main}>
        <Outlet context={ctx} />
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerMuted}>DenisHub · локальный видеохостинг · FFmpeg опционален для 480p</span>
      </footer>
    </div>
  );
}
