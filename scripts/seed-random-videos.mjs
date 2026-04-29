#!/usr/bin/env node
/**
 * Скачивает публичные тестовые MP4 и заливает их через POST /api/videos.
 *
 *   node scripts/seed-random-videos.mjs
 *   SEED_COUNT=50 API_URL=http://localhost:3001 node scripts/seed-random-videos.mjs
 */

const BASE = process.env.API_URL || "http://localhost:3001";
const SEED_COUNT = Math.min(500, Math.max(1, parseInt(process.env.SEED_COUNT || "50", 10) || 50));

/** Проверенные ответы 200 (не все длительности на samplelib открыты). */
const URL_POOL = [
  { url: "https://www.w3schools.com/html/mov_bbb.mp4", tag: "bbb" },
  { url: "https://samplelib.com/mp4/sample-5s.mp4", tag: "5s" },
  { url: "https://samplelib.com/mp4/sample-10s.mp4", tag: "10s" },
  { url: "https://samplelib.com/mp4/sample-15s.mp4", tag: "15s" },
  { url: "https://samplelib.com/mp4/sample-20s.mp4", tag: "20s" },
  { url: "https://samplelib.com/mp4/sample-30s.mp4", tag: "30s" },
];

async function getAuthToken() {
  const email = process.env.SEED_EMAIL || "seed-bot@local.test";
  const password = process.env.SEED_PASSWORD || "seedseed12";
  let res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (res.ok) {
    const j = await res.json();
    return j.token;
  }
  res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, displayName: "Seeder" }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Авторизация сидера: ${res.status} ${t.slice(0, 200)}`);
  }
  const j = await res.json();
  return j.token;
}

async function main() {
  const health = await fetch(`${BASE}/api/health`);
  if (!health.ok) {
    throw new Error(
      `Сервер не отвечает на ${BASE}. Запустите: npm run dev -w server (или npm run start).`
    );
  }

  const token = await getAuthToken();
  const authHeaders = { Authorization: `Bearer ${token}` };

  let ok = 0;
  let fail = 0;

  for (let i = 1; i <= SEED_COUNT; i++) {
    const spec = URL_POOL[(i - 1) % URL_POOL.length];
    const filename = `seed-${i}-${spec.tag}.mp4`;
    const title = `Тестовый ролик ${i} (${spec.tag})`;

    process.stdout.write(`[${i}/${SEED_COUNT}] ${filename}… `);

    const dl = await fetch(spec.url, { redirect: "follow" });
    if (!dl.ok) {
      console.log(`скачивание ${dl.status}`);
      fail++;
      continue;
    }
    const buf = Buffer.from(await dl.arrayBuffer());
    const type = dl.headers.get("content-type") || "video/mp4";
    const blob = new Blob([buf], { type: type.startsWith("video/") ? type : "video/mp4" });
    const fd = new FormData();
    fd.append("video", blob, filename);
    fd.append("title", title);
    const catN = ((i - 1) % 8) + 1;
    fd.append("tags", `тест,клип,${spec.tag},категория${catN}`);

    const up = await fetch(`${BASE}/api/videos`, { method: "POST", headers: authHeaders, body: fd });
    if (!up.ok) {
      const text = await up.text();
      console.log(`загрузка ${up.status}: ${text.slice(0, 120)}`);
      fail++;
      continue;
    }
    await up.json();
    console.log(`OK (${(buf.length / 1024 / 1024).toFixed(2)} МБ)`);
    ok++;
  }

  console.log(`\nГотово: залито ${ok}, ошибок ${fail}, планировалось ${SEED_COUNT}`);
  if (ok === 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
