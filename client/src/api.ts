import { getStoredToken } from "@/auth/token";

const base = "";

export type UserDto = { id: string; email: string; displayName: string };

export type VideoDto = {
  id: string;
  userId: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  thumbFilename?: string;
  viewCount: number;
  createdAt: string;
  authorDisplayName: string;
  likeCount: number;
  dislikeCount: number;
  userVote: number | null;
  tags: string[];
  qualities: { label: string; filename: string }[];
};

export type VideoListResponse = {
  items: VideoDto[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
};

export type ListVideosParams = {
  q?: string;
  offset?: number;
  limit?: number;
  sort?: string;
  tags?: string;
  fromDate?: string;
  toDate?: string;
  minDuration?: string;
  maxDuration?: string;
  channelId?: string;
  feed?: "subscriptions";
};

function authHeader(): HeadersInit {
  const t = getStoredToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export async function register(
  email: string,
  password: string,
  displayName: string
): Promise<{ token: string; user: UserDto }> {
  const r = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, displayName }),
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Ошибка регистрации");
  return r.json() as Promise<{ token: string; user: UserDto }>;
}

export async function login(email: string, password: string): Promise<{ token: string; user: UserDto }> {
  const r = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Ошибка входа");
  return r.json() as Promise<{ token: string; user: UserDto }>;
}

export async function getMe(token?: string | null): Promise<UserDto> {
  const t = token ?? getStoredToken();
  const r = await fetch(`${base}/api/auth/me`, { headers: { Authorization: `Bearer ${t}` } });
  if (!r.ok) throw new Error("me");
  return r.json() as Promise<UserDto>;
}

export async function listVideos(params: ListVideosParams): Promise<VideoListResponse> {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.offset != null) sp.set("offset", String(params.offset));
  if (params.limit != null) sp.set("limit", String(params.limit));
  if (params.sort) sp.set("sort", params.sort);
  if (params.tags) sp.set("tags", params.tags);
  if (params.fromDate) sp.set("fromDate", params.fromDate);
  if (params.toDate) sp.set("toDate", params.toDate);
  if (params.minDuration) sp.set("minDuration", params.minDuration);
  if (params.maxDuration) sp.set("maxDuration", params.maxDuration);
  if (params.channelId) sp.set("channelId", params.channelId);
  if (params.feed) sp.set("feed", params.feed);
  const r = await fetch(`${base}/api/videos?${sp}`, { headers: { ...authHeader() } });
  if (!r.ok) throw new Error("list");
  return r.json() as Promise<VideoListResponse>;
}

export async function fetchVideo(id: string): Promise<VideoDto> {
  const r = await fetch(`${base}/api/videos/${id}`, { headers: { ...authHeader() } });
  if (!r.ok) throw new Error("Not found");
  return r.json() as Promise<VideoDto>;
}

export function mediaUrl(filename: string): string {
  return `${base}/media/${encodeURIComponent(filename)}`;
}

export async function uploadVideo(
  file: File,
  title: string,
  thumbnail: Blob | null | undefined,
  tags: string
): Promise<VideoDto> {
  const t = title.trim();
  if (!t) throw new Error("Укажите название видео");
  const fd = new FormData();
  fd.append("video", file);
  fd.append("title", t);
  if (tags.trim()) fd.append("tags", tags.trim());
  if (thumbnail && thumbnail.size > 0) fd.append("thumbnail", thumbnail, "thumb.jpg");
  const r = await fetch(`${base}/api/videos`, { method: "POST", headers: { ...authHeader() }, body: fd });
  if (!r.ok) {
    const err = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? "Upload failed");
  }
  return r.json() as Promise<VideoDto>;
}

export async function deleteVideo(id: string): Promise<void> {
  const r = await fetch(`${base}/api/videos/${id}`, { method: "DELETE", headers: { ...authHeader() } });
  if (!r.ok && r.status !== 204) throw new Error("Delete failed");
}

export async function registerVideoView(id: string): Promise<number> {
  const r = await fetch(`${base}/api/videos/${id}/view`, { method: "POST" });
  if (!r.ok) throw new Error("View failed");
  const j = (await r.json()) as { viewCount?: number };
  return typeof j.viewCount === "number" ? j.viewCount : 0;
}

export async function voteVideo(id: string, value: 1 | -1 | 0): Promise<{
  likeCount: number;
  dislikeCount: number;
  userVote: number | null;
}> {
  const r = await fetch(`${base}/api/videos/${id}/vote`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader() },
    body: JSON.stringify({ value }),
  });
  if (!r.ok) throw new Error("vote");
  return r.json() as Promise<{ likeCount: number; dislikeCount: number; userVote: number | null }>;
}

export type CommentDto = {
  id: string;
  body: string;
  created_at: string;
  authorDisplayName: string;
  userId: string;
};

export async function listComments(videoId: string): Promise<CommentDto[]> {
  const r = await fetch(`${base}/api/videos/${videoId}/comments`);
  if (!r.ok) throw new Error("comments");
  return r.json() as Promise<CommentDto[]>;
}

export async function postComment(videoId: string, body: string): Promise<CommentDto> {
  const r = await fetch(`${base}/api/videos/${videoId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader() },
    body: JSON.stringify({ body }),
  });
  if (!r.ok) throw new Error("post comment");
  return r.json() as Promise<CommentDto>;
}

export async function subscribe(channelId: string): Promise<void> {
  const r = await fetch(`${base}/api/users/${channelId}/subscribe`, {
    method: "POST",
    headers: { ...authHeader() },
  });
  if (!r.ok) throw new Error("subscribe");
}

export async function unsubscribe(channelId: string): Promise<void> {
  const r = await fetch(`${base}/api/users/${channelId}/subscribe`, {
    method: "DELETE",
    headers: { ...authHeader() },
  });
  if (!r.ok && r.status !== 204) throw new Error("unsub");
}

export async function subscriptionStatus(channelId: string): Promise<{ subscribed: boolean }> {
  const r = await fetch(`${base}/api/users/${channelId}/subscription`, { headers: { ...authHeader() } });
  if (!r.ok) return { subscribed: false };
  return r.json() as Promise<{ subscribed: boolean }>;
}

export async function postProgress(videoId: string, positionSeconds: number): Promise<void> {
  await fetch(`${base}/api/videos/${videoId}/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader() },
    body: JSON.stringify({ positionSeconds }),
  });
}

export type ContinueItem = {
  id: string;
  title: string;
  filename: string;
  thumb_filename: string | null;
  duration_seconds: number | null;
  position_seconds: number;
  updated_at: string;
};

export async function listContinue(): Promise<ContinueItem[]> {
  const r = await fetch(`${base}/api/history/continue`, { headers: { ...authHeader() } });
  if (!r.ok) return [];
  return r.json() as Promise<ContinueItem[]>;
}

export type NotificationDto = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
};

export async function listNotifications(): Promise<NotificationDto[]> {
  const r = await fetch(`${base}/api/notifications`, { headers: { ...authHeader() } });
  if (!r.ok) return [];
  return r.json() as Promise<NotificationDto[]>;
}

export async function markNotificationRead(id: string): Promise<void> {
  await fetch(`${base}/api/notifications/${id}/read`, { method: "POST", headers: { ...authHeader() } });
}

export async function markAllNotificationsRead(): Promise<void> {
  await fetch(`${base}/api/notifications/read-all`, { method: "POST", headers: { ...authHeader() } });
}

export type PlaylistSummary = { id: string; title: string; created_at: string; videoCount: number };

export async function listMyPlaylists(): Promise<PlaylistSummary[]> {
  const r = await fetch(`${base}/api/playlists/mine`, { headers: { ...authHeader() } });
  if (!r.ok) return [];
  return r.json() as Promise<PlaylistSummary[]>;
}

export async function createPlaylist(title: string): Promise<{ id: string; title: string }> {
  const r = await fetch(`${base}/api/playlists`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader() },
    body: JSON.stringify({ title }),
  });
  if (!r.ok) throw new Error("playlist");
  return r.json() as Promise<{ id: string; title: string }>;
}
