import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { LibraryShell } from "./components/LibraryShell";
import { MyVideosPage } from "./pages/MyVideosPage";
import { RecommendedPage } from "./pages/RecommendedPage";
import { WatchPage } from "./pages/WatchPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SubscriptionsFeedPage } from "./pages/SubscriptionsFeedPage";
import { PlaylistsPage } from "./pages/PlaylistsPage";
import { PlaylistDetailPage } from "./pages/PlaylistDetailPage";

export function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route element={<Layout />}>
        <Route element={<LibraryShell />}>
          <Route index element={<RecommendedPage />} />
          <Route path="my" element={<MyVideosPage />} />
        </Route>
        <Route path="upload" element={<Navigate to="/my#upload" replace />} />
        <Route path="watch/:id" element={<WatchPage />} />
        <Route path="feed" element={<SubscriptionsFeedPage />} />
        <Route path="playlists" element={<PlaylistsPage />} />
        <Route path="playlists/:id" element={<PlaylistDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
