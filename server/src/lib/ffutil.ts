import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, parse } from "node:path";

export function ffprobeDurationSec(filePath: string): number | null {
  try {
    const r = execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ],
      { encoding: "utf8", maxBuffer: 10 << 20 }
    );
    const v = parseFloat(String(r).trim());
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** Пишет рядом файл `basename.480p.mp4`. Возвращает имя файла при успехе. */
export function tryTranscode480p(inputPath: string): string | null {
  const dir = dirname(inputPath);
  const { name } = parse(inputPath);
  const outName = `${name}.480p.mp4`;
  const outPath = join(dir, outName);
  try {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        inputPath,
        "-vf",
        "scale=-2:480",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "28",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        outPath,
      ],
      { stdio: "ignore", maxBuffer: 80 << 20 }
    );
    return existsSync(outPath) ? outName : null;
  } catch {
    return null;
  }
}
