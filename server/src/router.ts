import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { Router } from "express";
import { unlink } from "node:fs/promises";
import { join } from "node:path";
import type { Multer } from "multer";
import { v4 as uuidv4 } from "uuid";
import { getDb, legacyUserId } from "./db.js";
import { tagsIncludeKnownCategory } from "./videoCategories.js";
import { ffprobeDurationSec, tryTranscode480p } from "./lib/ffutil.js";
import type { AuthedRequest } from "./lib/authJwt.js";
import { getBearer, optionalAuth, requireAuth, signUserToken, verifyUserToken } from "./lib/authJwt.js";

type Upload = Multer;

function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20);
}

function notify(userId: string, type: string, title: string, body?: string): void {
  const d = getDb();
  d.prepare(
    `INSERT INTO notifications (id, user_id, type, title, body, read_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)`
  ).run(uuidv4(), userId, type, title, body ?? null, new Date().toISOString());
}

function rowToVideo(
  r: Record<string, unknown>,
  extras?: { userVote?: number | null; tags?: string[] }
): Record<string, unknown> {
  let qualities: unknown[] = [];
  try {
    if (r.qualities_json && typeof r.qualities_json === "string") {
      qualities = JSON.parse(r.qualities_json) as unknown[];
    }
  } catch {
    qualities = [];
  }
  const tags =
    extras?.tags ??
    (typeof r.tag_names === "string" && r.tag_names
      ? String(r.tag_names).split(",").filter(Boolean)
      : []);
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    filename: r.filename,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    durationSeconds: r.duration_seconds == null ? null : Number(r.duration_seconds),
    thumbFilename: r.thumb_filename ?? undefined,
    viewCount: Number(r.view_count ?? 0),
    createdAt: r.created_at,
    authorDisplayName: r.author_display_name,
    likeCount: Number(r.like_count ?? 0),
    dislikeCount: Number(r.dislike_count ?? 0),
    userVote: extras?.userVote ?? null,
    tags,
    qualities,
  };
}

export function createApiRouter(upload: Upload, uploadsDir: string): Router {
  const r = Router();
  r.use(optionalAuth);

  r.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  r.post("/auth/register", (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const displayName =
      typeof req.body?.displayName === "string" && req.body.displayName.trim()
        ? req.body.displayName.trim().slice(0, 80)
        : email.split("@")[0] || "Пользователь";
    if (!email.includes("@") || password.length < 6) {
      res.status(400).json({ error: "Некорректный email или пароль (мин. 6 символов)" });
      return;
    }
    const id = uuidv4();
    const d = getDb();
    try {
      d.prepare(
        `INSERT INTO users (id, email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?)`
      ).run(id, email, bcrypt.hashSync(password, 10), displayName, new Date().toISOString());
    } catch {
      res.status(409).json({ error: "Email уже занят" });
      return;
    }
    const token = signUserToken(id);
    res.status(201).json({ token, user: { id, email, displayName } });
  });

  r.post("/auth/login", (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const row = getDb()
      .prepare(`SELECT id, email, display_name, password_hash FROM users WHERE email = ?`)
      .get(email) as
      | { id: string; email: string; display_name: string; password_hash: string }
      | undefined;
    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      res.status(401).json({ error: "Неверный email или пароль" });
      return;
    }
    res.json({
      token: signUserToken(row.id),
      user: { id: row.id, email: row.email, displayName: row.display_name },
    });
  });

  r.get("/auth/me", (req: AuthedRequest, res) => {
    const t = getBearer(req);
    if (!t) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const p = verifyUserToken(t);
    if (!p) {
      res.status(401).json({ error: "Invalid token" });
      return;
    }
    const row = getDb()
      .prepare(`SELECT id, email, display_name FROM users WHERE id = ?`)
      .get(p.sub) as { id: string; email: string; display_name: string } | undefined;
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ id: row.id, email: row.email, displayName: row.display_name });
  });

  r.get("/videos", (req: AuthedRequest, res) => {
    const d = getDb();
    const limit = Math.min(20, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10) || 20));
    const offset = Math.max(0, parseInt(String(req.query.offset ?? "0"), 10) || 0);
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate.trim() : "";
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate.trim() : "";
    const minDur = req.query.minDuration != null ? Number(req.query.minDuration) : NaN;
    const maxDur = req.query.maxDuration != null ? Number(req.query.maxDuration) : NaN;
    const sort = typeof req.query.sort === "string" ? req.query.sort : "newest";
    const tagFilter = typeof req.query.tags === "string" ? req.query.tags.trim() : "";
    const channelId = typeof req.query.channelId === "string" ? req.query.channelId.trim() : "";
    const mineOnly = req.query.mine === "1" || req.query.mine === "true";
    const feedSubs = req.query.feed === "subscriptions";

    if (feedSubs) {
      if (!req.userId) {
        res.status(401).json({ error: "Войдите, чтобы видеть ленту подписок" });
        return;
      }
    }

    const conditions: string[] = ["1=1"];
    const params: unknown[] = [];

    if (q) {
      conditions.push("instr(lower(v.title), lower(?)) > 0");
      params.push(q);
    }
    if (fromDate) {
      conditions.push("v.created_at >= ?");
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push("v.created_at <= ?");
      params.push(toDate.endsWith("Z") ? toDate : `${toDate}T23:59:59.999Z`);
    }
    if (Number.isFinite(minDur) && minDur >= 0) {
      conditions.push("COALESCE(v.duration_seconds, 0) >= ?");
      params.push(minDur);
    }
    if (Number.isFinite(maxDur) && maxDur >= 0) {
      conditions.push("(v.duration_seconds IS NOT NULL AND v.duration_seconds <= ?)");
      params.push(maxDur);
    }
    if (mineOnly) {
      if (!req.userId) {
        res.status(401).json({ error: "Войдите, чтобы видеть свои видео" });
        return;
      }
      conditions.push("v.user_id = ?");
      params.push(req.userId);
    } else if (channelId) {
      conditions.push("v.user_id = ?");
      params.push(channelId);
    }
    if (feedSubs && req.userId) {
      conditions.push(
        `v.user_id IN (SELECT channel_id FROM subscriptions WHERE subscriber_id = ?)`
      );
      params.push(req.userId);
    }

    const tagNames = tagFilter
      ? tagFilter
          .split(/[,;]+/)
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [];
    let tagJoin = "";
    if (tagNames.length > 0) {
      const ph = tagNames.map(() => "?").join(",");
      tagJoin = ` AND v.id IN (
        SELECT vt.video_id FROM video_tags vt
        JOIN tags t ON t.id = vt.tag_id
        WHERE lower(t.name) IN (${ph})
        GROUP BY vt.video_id
        HAVING COUNT(DISTINCT t.id) = ${tagNames.length}
      )`;
      params.push(...tagNames);
    }

    let orderBy = "v.created_at DESC";
    if (sort === "oldest") orderBy = "v.created_at ASC";
    else if (sort === "popular" || sort === "views") orderBy = "v.view_count DESC, v.created_at DESC";
    else if (sort === "title") orderBy = "v.title COLLATE NOCASE ASC";

    const whereSql = conditions.join(" AND ") + tagJoin;
    const countRow = d
      .prepare(
        `SELECT COUNT(*) as c FROM videos v JOIN users u ON u.id = v.user_id WHERE ${whereSql}`
      )
      .get(...params) as { c: number };

    const rows = d
      .prepare(
        `SELECT v.*, u.display_name as author_display_name,
        (SELECT group_concat(t.name) FROM video_tags vt JOIN tags t ON t.id = vt.tag_id WHERE vt.video_id = v.id) as tag_names,
        (SELECT COUNT(*) FROM video_votes vv WHERE vv.video_id = v.id AND vv.value = 1) as like_count,
        (SELECT COUNT(*) FROM video_votes vv WHERE vv.video_id = v.id AND vv.value = -1) as dislike_count
        FROM videos v JOIN users u ON u.id = v.user_id
        WHERE ${whereSql}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Record<string, unknown>[];

    const uid = req.userId;
    let voteMap = new Map<string, number>();
    if (uid && rows.length > 0) {
      const ids = rows.map((x) => x.id as string);
      const vrows = d
        .prepare(
          `SELECT video_id, value FROM video_votes WHERE user_id = ? AND video_id IN (${ids.map(() => "?").join(",")})`
        )
        .all(uid, ...ids) as { video_id: string; value: number }[];
      voteMap = new Map(vrows.map((x) => [x.video_id, x.value]));
    }

    const items = rows.map((row) =>
      rowToVideo(row, { userVote: voteMap.get(row.id as string) ?? null })
    );
    res.json({ items, total: countRow.c, offset, limit, hasMore: offset + rows.length < countRow.c });
  });

  r.get("/videos/:id", (req: AuthedRequest, res) => {
    const d = getDb();
    const row = d
      .prepare(
        `SELECT v.*, u.display_name as author_display_name,
        (SELECT group_concat(t.name) FROM video_tags vt JOIN tags t ON t.id = vt.tag_id WHERE vt.video_id = v.id) as tag_names,
        (SELECT COUNT(*) FROM video_votes vv WHERE vv.video_id = v.id AND vv.value = 1) as like_count,
        (SELECT COUNT(*) FROM video_votes vv WHERE vv.video_id = v.id AND vv.value = -1) as dislike_count
        FROM videos v JOIN users u ON u.id = v.user_id WHERE v.id = ?`
      )
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    let userVote: number | null = null;
    if (req.userId) {
      const v = d
        .prepare(`SELECT value FROM video_votes WHERE user_id = ? AND video_id = ?`)
        .get(req.userId, req.params.id) as { value: number } | undefined;
      userVote = v?.value ?? null;
    }
    res.json(rowToVideo(row, { userVote }));
  });

  r.post("/videos/:id/view", (req, res) => {
    const d = getDb();
    const r0 = d.prepare(`SELECT view_count FROM videos WHERE id = ?`).get(req.params.id) as
      | { view_count: number }
      | undefined;
    if (!r0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const next = (r0.view_count ?? 0) + 1;
    d.prepare(`UPDATE videos SET view_count = ? WHERE id = ?`).run(next, req.params.id);
    res.json({ viewCount: next });
  });

  r.post(
    "/videos",
    requireAuth,
    upload.fields([
      { name: "video", maxCount: 1 },
      { name: "thumbnail", maxCount: 1 },
    ]),
    (req: AuthedRequest, res) => {
      try {
        const uid = req.userId!;
        const files = req.files as Record<string, Express.Multer.File[]> | undefined;
        const videoFile = files?.video?.[0];
        if (!videoFile) {
          res.status(400).json({ error: "No video file" });
          return;
        }
        const thumbFile = files?.thumbnail?.[0];
        const titleCandidate = typeof req.body?.title === "string" ? req.body.title.trim() : "";
        if (!titleCandidate) {
          void unlink(videoFile.path).catch(() => {});
          if (thumbFile?.path) void unlink(thumbFile.path).catch(() => {});
          res.status(400).json({ error: "Укажите название видео" });
          return;
        }
        const title = titleCandidate.slice(0, 200);
        const tags = parseTags(req.body?.tags);
        if (tags.length === 0) {
          void unlink(videoFile.path).catch(() => {});
          if (thumbFile?.path) void unlink(thumbFile.path).catch(() => {});
          res.status(400).json({ error: "Укажите минимум один тег категории" });
          return;
        }
        if (!tagsIncludeKnownCategory(tags)) {
          void unlink(videoFile.path).catch(() => {});
          if (thumbFile?.path) void unlink(thumbFile.path).catch(() => {});
          res.status(400).json({ error: "Нужна категория из списка (категория1 … категория8)" });
          return;
        }

        const id = uuidv4();
        const videoPath = join(uploadsDir, videoFile.filename);
        const duration = ffprobeDurationSec(videoPath);
        let qualities: { label: string; filename: string }[] = [];
        const q480 = tryTranscode480p(videoPath);
        if (q480) qualities = [{ label: "480p", filename: q480 }];

        const d = getDb();
        d.prepare(
          `INSERT INTO videos (id, user_id, title, filename, mime_type, size_bytes, duration_seconds, thumb_filename, view_count, created_at, qualities_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        ).run(
          id,
          uid,
          title,
          videoFile.filename,
          videoFile.mimetype,
          videoFile.size,
          duration,
          thumbFile?.filename ?? null,
          new Date().toISOString(),
          qualities.length ? JSON.stringify(qualities) : null
        );

        const insTag = d.prepare(`INSERT OR IGNORE INTO tags (name) VALUES (?)`);
        const tagId = d.prepare(`SELECT id FROM tags WHERE name = ?`);
        const linkTag = d.prepare(`INSERT OR IGNORE INTO video_tags (video_id, tag_id) VALUES (?, ?)`);
        for (const name of tags) {
          insTag.run(name);
          const tid = (tagId.get(name) as { id: number }).id;
          linkTag.run(id, tid);
        }

        const row = d
          .prepare(
            `SELECT v.*, u.display_name as author_display_name,
            (SELECT group_concat(t.name) FROM video_tags vt JOIN tags t ON t.id = vt.tag_id WHERE vt.video_id = v.id) as tag_names,
            0 as like_count, 0 as dislike_count
            FROM videos v JOIN users u ON u.id = v.user_id WHERE v.id = ?`
          )
          .get(id) as Record<string, unknown>;
        res.status(201).json(rowToVideo(row, { userVote: null }));
      } catch (e) {
        const message = e instanceof Error ? e.message : "Upload failed";
        res.status(400).json({ error: message });
      }
    }
  );

  r.delete("/videos/:id", requireAuth, (req: AuthedRequest, res) => {
    const d = getDb();
    const row = d.prepare(`SELECT * FROM videos WHERE id = ?`).get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (String(row.user_id) !== req.userId) {
      res.status(403).json({ error: "Только автор может удалить ролик" });
      return;
    }
    d.prepare(`DELETE FROM videos WHERE id = ?`).run(req.params.id);
    void unlink(join(uploadsDir, String(row.filename))).catch(() => {});
    if (row.thumb_filename) void unlink(join(uploadsDir, String(row.thumb_filename))).catch(() => {});
    try {
      const qraw = row.qualities_json;
      const qj = qraw ? JSON.parse(String(qraw)) : [];
      for (const q of qj as { filename?: string }[]) {
        if (q.filename) void unlink(join(uploadsDir, q.filename)).catch(() => {});
      }
    } catch {
      /* */
    }
    res.status(204).send();
  });

  r.get("/videos/:id/comments", (req, res) => {
    const rows = getDb()
      .prepare(
        `SELECT c.id, c.body, c.created_at, u.display_name as authorDisplayName, u.id as userId
         FROM comments c JOIN users u ON u.id = c.user_id WHERE c.video_id = ? ORDER BY c.created_at ASC LIMIT 200`
      )
      .all(req.params.id) as Record<string, unknown>[];
    res.json(rows);
  });

  r.post("/videos/:id/comments", requireAuth, (req: AuthedRequest, res) => {
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    if (!body || body.length > 2000) {
      res.status(400).json({ error: "Комментарий 1–2000 символов" });
      return;
    }
    const vid = req.params.id;
    const d = getDb();
    const v = d.prepare(`SELECT id, user_id FROM videos WHERE id = ?`).get(vid) as
      | { id: string; user_id: string }
      | undefined;
    if (!v) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const cid = uuidv4();
    const now = new Date().toISOString();
    d.prepare(
      `INSERT INTO comments (id, video_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)`
    ).run(cid, vid, req.userId!, body, now);
    if (v.user_id !== req.userId) {
      notify(v.user_id, "comment", "Новый комментарий", body.slice(0, 120));
    }
    const row = d
      .prepare(
        `SELECT c.id, c.body, c.created_at, u.display_name as authorDisplayName, u.id as userId
         FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`
      )
      .get(cid) as Record<string, unknown>;
    res.status(201).json(row);
  });

  r.post("/videos/:id/vote", requireAuth, (req: AuthedRequest, res) => {
    const val = Number(req.body?.value);
    if (![1, -1, 0].includes(val)) {
      res.status(400).json({ error: "value: 1, -1 или 0" });
      return;
    }
    const d = getDb();
    const ex = d.prepare(`SELECT id FROM videos WHERE id = ?`).get(req.params.id);
    if (!ex) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (val === 0) {
      d.prepare(`DELETE FROM video_votes WHERE user_id = ? AND video_id = ?`).run(req.userId, req.params.id);
    } else {
      d.prepare(
        `INSERT INTO video_votes (user_id, video_id, value) VALUES (?, ?, ?)
         ON CONFLICT(user_id, video_id) DO UPDATE SET value = excluded.value`
      ).run(req.userId!, req.params.id, val);
    }
    const likeCount = Number(
      (d
        .prepare(`SELECT COUNT(*) as c FROM video_votes WHERE video_id = ? AND value = 1`)
        .get(req.params.id) as { c: number }).c
    );
    const dislikeCount = Number(
      (d
        .prepare(`SELECT COUNT(*) as c FROM video_votes WHERE video_id = ? AND value = -1`)
        .get(req.params.id) as { c: number }).c
    );
    const cur =
      val === 0
        ? null
        : ((d
            .prepare(`SELECT value FROM video_votes WHERE user_id = ? AND video_id = ?`)
            .get(req.userId, req.params.id) as { value: number } | undefined)?.value ?? null);
    res.json({ likeCount, dislikeCount, userVote: cur });
  });

  r.post("/users/:channelId/subscribe", requireAuth, (req: AuthedRequest, res) => {
    const channelId = String(req.params.channelId);
    if (channelId === req.userId) {
      res.status(400).json({ error: "Нельзя подписаться на себя" });
      return;
    }
    const d = getDb();
    const u = d.prepare(`SELECT id FROM users WHERE id = ?`).get(channelId);
    if (!u) {
      res.status(404).json({ error: "Канал не найден" });
      return;
    }
    d.prepare(
      `INSERT OR IGNORE INTO subscriptions (subscriber_id, channel_id, created_at) VALUES (?, ?, ?)`
    ).run(req.userId, channelId, new Date().toISOString());
    notify(channelId, "subscribe", "Новый подписчик", `Пользователь подписался на ваш канал`);
    res.status(204).send();
  });

  r.delete("/users/:channelId/subscribe", requireAuth, (req: AuthedRequest, res) => {
    getDb()
      .prepare(`DELETE FROM subscriptions WHERE subscriber_id = ? AND channel_id = ?`)
      .run(req.userId, String(req.params.channelId));
    res.status(204).send();
  });

  r.get("/users/:id/subscription", (req: AuthedRequest, res) => {
    if (!req.userId) {
      res.json({ subscribed: false });
      return;
    }
    const row = getDb()
      .prepare(`SELECT 1 as x FROM subscriptions WHERE subscriber_id = ? AND channel_id = ?`)
      .get(req.userId, req.params.id) as { x: number } | undefined;
    res.json({ subscribed: Boolean(row) });
  });

  r.get("/playlists/mine", requireAuth, (req: AuthedRequest, res) => {
    const rows = getDb()
      .prepare(
        `SELECT p.id, p.title, p.created_at,
        (SELECT COUNT(*) FROM playlist_items pi WHERE pi.playlist_id = p.id) as videoCount
        FROM playlists p WHERE p.user_id = ? ORDER BY p.created_at DESC`
      )
      .all(req.userId!) as Record<string, unknown>[];
    res.json(rows);
  });

  r.post("/playlists", requireAuth, (req: AuthedRequest, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 120) : "";
    if (!title) {
      res.status(400).json({ error: "Название плейлиста" });
      return;
    }
    const id = uuidv4();
    getDb()
      .prepare(`INSERT INTO playlists (id, user_id, title, created_at) VALUES (?, ?, ?, ?)`)
      .run(id, req.userId!, title, new Date().toISOString());
    res.status(201).json({ id, title });
  });

  r.get("/playlists/:id", (req: AuthedRequest, res) => {
    const d = getDb();
    const p = d.prepare(`SELECT id, user_id, title FROM playlists WHERE id = ?`).get(req.params.id) as
      | { id: string; user_id: string; title: string }
      | undefined;
    if (!p) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const rawItems = d
      .prepare(
        `SELECT v.*, u.display_name as author_display_name,
        (SELECT group_concat(t.name) FROM video_tags vt JOIN tags t ON t.id = vt.tag_id WHERE vt.video_id = v.id) as tag_names,
        (SELECT COUNT(*) FROM video_votes vv WHERE vv.video_id = v.id AND vv.value = 1) as like_count,
        (SELECT COUNT(*) FROM video_votes vv WHERE vv.video_id = v.id AND vv.value = -1) as dislike_count,
        pi.position as playlist_position
         FROM playlist_items pi JOIN videos v ON v.id = pi.video_id JOIN users u ON u.id = v.user_id
         WHERE pi.playlist_id = ? ORDER BY pi.position ASC, v.created_at DESC`
      )
      .all(req.params.id) as Record<string, unknown>[];

    const uid = req.userId;
    let voteMap = new Map<string, number>();
    if (uid && rawItems.length > 0) {
      const ids = rawItems.map((x) => x.id as string);
      const vrows = d
        .prepare(
          `SELECT video_id, value FROM video_votes WHERE user_id = ? AND video_id IN (${ids.map(() => "?").join(",")})`
        )
        .all(uid, ...ids) as { video_id: string; value: number }[];
      voteMap = new Map(vrows.map((x) => [x.video_id, x.value]));
    }

    const items = rawItems.map((row) => {
      const { playlist_position: _p, ...videoRow } = row;
      return rowToVideo(videoRow, { userVote: voteMap.get(row.id as string) ?? null });
    });
    res.json({ id: p.id, userId: p.user_id, title: p.title, items });
  });

  r.post("/playlists/:id/items", requireAuth, (req: AuthedRequest, res) => {
    const videoId = typeof req.body?.videoId === "string" ? req.body.videoId : "";
    const d = getDb();
    const p = d.prepare(`SELECT user_id FROM playlists WHERE id = ?`).get(req.params.id) as
      | { user_id: string }
      | undefined;
    if (!p || p.user_id !== req.userId) {
      res.status(403).json({ error: "Нет доступа" });
      return;
    }
    const v = d.prepare(`SELECT id FROM videos WHERE id = ?`).get(videoId);
    if (!v) {
      res.status(404).json({ error: "Видео не найдено" });
      return;
    }
    const maxPos =
      (d
        .prepare(`SELECT COALESCE(MAX(position), -1) as m FROM playlist_items WHERE playlist_id = ?`)
        .get(req.params.id) as { m: number }).m + 1;
    d.prepare(
      `INSERT OR IGNORE INTO playlist_items (playlist_id, video_id, position) VALUES (?, ?, ?)`
    ).run(req.params.id, videoId, maxPos);
    res.status(204).send();
  });

  r.delete("/playlists/:id/items/:videoId", requireAuth, (req: AuthedRequest, res) => {
    const d = getDb();
    const p = d.prepare(`SELECT user_id FROM playlists WHERE id = ?`).get(req.params.id) as
      | { user_id: string }
      | undefined;
    if (!p || p.user_id !== req.userId) {
      res.status(403).json({ error: "Нет доступа" });
      return;
    }
    d.prepare(`DELETE FROM playlist_items WHERE playlist_id = ? AND video_id = ?`).run(
      req.params.id,
      req.params.videoId
    );
    res.status(204).send();
  });

  r.post("/videos/:id/progress", requireAuth, (req: AuthedRequest, res) => {
    const pos = Number(req.body?.positionSeconds);
    if (!Number.isFinite(pos) || pos < 0) {
      res.status(400).json({ error: "positionSeconds" });
      return;
    }
    const d = getDb();
    if (!d.prepare(`SELECT id FROM videos WHERE id = ?`).get(req.params.id)) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const now = new Date().toISOString();
    d.prepare(
      `INSERT INTO watch_history (user_id, video_id, position_seconds, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, video_id) DO UPDATE SET position_seconds = excluded.position_seconds, updated_at = excluded.updated_at`
    ).run(req.userId, req.params.id, pos, now);
    res.status(204).send();
  });

  r.get("/history/continue", requireAuth, (req: AuthedRequest, res) => {
    const rows = getDb()
      .prepare(
        `SELECT v.id, v.title, v.filename, v.thumb_filename, v.duration_seconds, h.position_seconds, h.updated_at
         FROM watch_history h JOIN videos v ON v.id = h.video_id
         WHERE h.user_id = ? AND h.position_seconds > 5
         ORDER BY h.updated_at DESC LIMIT 24`
      )
      .all(req.userId!) as Record<string, unknown>[];
    const filtered = rows.filter((r) => {
      const dur = r.duration_seconds == null ? null : Number(r.duration_seconds);
      const pos = Number(r.position_seconds);
      if (dur == null || !Number.isFinite(dur) || dur <= 0) return true;
      return pos < dur * 0.92;
    });
    res.json(filtered);
  });

  r.get("/notifications", requireAuth, (req: AuthedRequest, res) => {
    const rows = getDb()
      .prepare(
        `SELECT id, type, title, body, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`
      )
      .all(req.userId!) as Record<string, unknown>[];
    res.json(rows);
  });

  r.post("/notifications/:nid/read", requireAuth, (req: AuthedRequest, res) => {
    const nid = String(req.params.nid);
    getDb()
      .prepare(
        `UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL`
      )
      .run(new Date().toISOString(), nid, req.userId!);
    res.status(204).send();
  });

  r.post("/notifications/read-all", requireAuth, (req: AuthedRequest, res) => {
    const now = new Date().toISOString();
    getDb()
      .prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`)
      .run(now, req.userId!);
    res.status(204).send();
  });

  return r;
}
