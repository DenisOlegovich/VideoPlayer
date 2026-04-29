import cors from "cors";
import express, { type Response } from "express";
import multer from "multer";
import { existsSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { v4 as uuidv4 } from "uuid";
import { ensureEveryVideoHasCategory, initDb, migrateFromVideosJsonIfNeeded } from "./db.js";
import { createApiRouter } from "./router.js";
import { DATA_DIR, ensureDirs, UPLOADS_DIR } from "./storage.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const CLIENT_DIST = join(__dirname, "../../client/dist");

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

/** Имена в uploads — UUID; содержимое не меняется → долгий HTTP-кэш в браузере (обложки и видео). */
function setMediaCacheHeaders(res: Response, absPath: string): void {
  const ext = extname(absPath).toLowerCase();
  const long = "public, max-age=31536000, immutable";
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"].includes(ext)) {
    res.setHeader("Cache-Control", long);
    return;
  }
  if ([".mp4", ".webm", ".mov", ".m4v", ".ogv", ".mkv"].includes(ext)) {
    res.setHeader("Cache-Control", long);
    return;
  }
  res.setHeader("Cache-Control", "public, max-age=86400");
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = file.originalname.includes(".")
      ? file.originalname.slice(file.originalname.lastIndexOf("."))
      : "";
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === "video") {
      if (!file.mimetype.startsWith("video/")) {
        cb(new Error("Only video files are allowed"));
        return;
      }
      cb(null, true);
      return;
    }
    if (file.fieldname === "thumbnail") {
      const ok =
        file.mimetype === "image/jpeg" ||
        file.mimetype === "image/png" ||
        file.mimetype === "image/webp";
      if (!ok) {
        cb(new Error("Thumbnail must be JPEG, PNG or WebP"));
        return;
      }
      cb(null, true);
      return;
    }
    cb(new Error("Unexpected upload field"));
  },
});

app.use(
  "/media",
  express.static(UPLOADS_DIR, {
    acceptRanges: true,
    fallthrough: false,
    setHeaders(res, absPath) {
      setMediaCacheHeaders(res, absPath);
    },
  })
);

app.use("/api", createApiRouter(upload, UPLOADS_DIR));

if (existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST, { index: false }));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/media")) {
      next();
      return;
    }
    res.sendFile(join(CLIENT_DIST, "index.html"));
  });
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ error: "File too large (max 500 MB)" });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : "Server error";
  const bad400 =
    msg === "Only video files are allowed" ||
    msg.startsWith("Thumbnail must") ||
    msg === "Unexpected upload field";
  const code = bad400 ? 400 : 500;
  res.status(code).json({ error: msg });
});

await ensureDirs();
initDb(DATA_DIR);
await migrateFromVideosJsonIfNeeded(DATA_DIR, join(DATA_DIR, "videos.json"));
ensureEveryVideoHasCategory();

app.listen(PORT, () => {
  console.log(`Server http://localhost:${PORT}`);
  if (existsSync(CLIENT_DIST)) {
    console.log("Serving client from", CLIENT_DIST);
  }
});
