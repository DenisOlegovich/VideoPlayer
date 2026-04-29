function waitMediaEvent(
  el: HTMLVideoElement,
  okName: "loadedmetadata" | "seeked" | "loadeddata"
): Promise<void> {
  return new Promise((resolve, reject) => {
    const onOk = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error("video"));
    };
    const cleanup = () => {
      el.removeEventListener(okName, onOk);
      el.removeEventListener("error", onErr);
    };
    el.addEventListener(okName, onOk, { once: true });
    el.addEventListener("error", onErr, { once: true });
  });
}

/** Достаёт кадр из локального файла для превью на сервере. */
export async function captureVideoFrameJpeg(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await waitMediaEvent(video, "loadedmetadata");
    const d = video.duration;
    const t =
      d && Number.isFinite(d) && d > 0
        ? Math.min(Math.max(0.05, d * 0.12), Math.max(0.05, d - 0.05))
        : 0;
    video.currentTime = t;
    await waitMediaEvent(video, "seeked");

    const w0 = video.videoWidth;
    const h0 = video.videoHeight;
    if (!w0 || !h0) return null;

    const maxW = 640;
    let tw = w0;
    let th = h0;
    if (tw > maxW) {
      th = (h0 * maxW) / w0;
      tw = maxW;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(tw);
    canvas.height = Math.round(th);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    return await new Promise<Blob | null>((res) =>
      canvas.toBlob((b) => res(b), "image/jpeg", 0.86)
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}
