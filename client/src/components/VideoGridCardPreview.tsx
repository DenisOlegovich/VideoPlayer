import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Text, chakra } from "@chakra-ui/react";
import type { VideoDto } from "@/api";
import { mediaUrl } from "@/api";
import { formatViewCount } from "@/util";
import { C } from "@/theme/colors";

const Img = chakra("img");
const VideoTag = chakra("video");

type Props = { video: VideoDto };

const HOVER_DELAY_MS = 120;

function seekPreviewFrame(v: HTMLVideoElement) {
  try {
    const d = v.duration;
    if (d && Number.isFinite(d) && d > 0) {
      v.currentTime = Math.min(Math.max(0.05, d * 0.12), Math.max(0.05, d - 0.05));
    } else {
      v.currentTime = 0;
    }
  } catch {
    /* ignore */
  }
}

export function VideoGridCardPreview({ video: v }: Props) {
  const vidRef = useRef<HTMLVideoElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hover, setHover] = useState(false);
  const [noThumbFailed, setNoThumbFailed] = useState(false);

  const vidSrc = mediaUrl(v.filename);
  const thumbUrl = v.thumbFilename ? mediaUrl(v.thumbFilename) : null;

  const clearHoverTimer = useCallback(() => {
    if (hoverTimer.current != null) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }, []);

  const stopPreview = useCallback(() => {
    clearHoverTimer();
    setHover(false);
    const el = vidRef.current;
    if (!el) return;
    el.pause();
    el.loop = false;
    if (thumbUrl) {
      el.currentTime = 0;
    } else {
      seekPreviewFrame(el);
    }
  }, [clearHoverTimer, thumbUrl]);

  const startPreview = useCallback(() => {
    clearHoverTimer();
    hoverTimer.current = setTimeout(() => {
      hoverTimer.current = null;
      setHover(true);
      const el = vidRef.current;
      if (!el) return;
      el.loop = true;
      if (thumbUrl) el.currentTime = 0;
      void el.play().catch(() => {});
    }, HOVER_DELAY_MS);
  }, [clearHoverTimer, thumbUrl]);

  useEffect(() => () => clearHoverTimer(), [clearHoverTimer]);

  const onLoadedMetadata = useCallback(() => {
    const el = vidRef.current;
    if (!el || thumbUrl) return;
    seekPreviewFrame(el);
  }, [thumbUrl]);

  return (
    <Box
      position="relative"
      aspectRatio="16/9"
      bg="#0a0a0a"
      overflow="hidden"
      onPointerEnter={startPreview}
      onPointerLeave={stopPreview}
    >
      {thumbUrl ? (
        <Img
          src={thumbUrl}
          alt=""
          position="absolute"
          inset={0}
          w="100%"
          h="100%"
          objectFit="cover"
          loading="lazy"
          decoding="async"
          pointerEvents="none"
          opacity={hover ? 0 : 1}
          transition="opacity 0.2s ease-out"
        />
      ) : noThumbFailed ? (
        <Box
          position="absolute"
          inset={0}
          bgImage="linear-gradient(160deg, #2a2a2a 0%, #0a0a0a 100%)"
          aria-hidden
        />
      ) : null}

      {!noThumbFailed ? (
        <VideoTag
          ref={vidRef}
          key={v.id}
          src={vidSrc}
          muted
          playsInline
          preload={thumbUrl ? "none" : "metadata"}
          position="absolute"
          inset={0}
          w="100%"
          h="100%"
          objectFit="cover"
          pointerEvents="none"
          opacity={thumbUrl ? (hover ? 1 : 0) : 1}
          transition={thumbUrl ? "opacity 0.22s ease-out" : undefined}
          aria-hidden
          onLoadedMetadata={onLoadedMetadata}
          onError={() => setNoThumbFailed(true)}
        />
      ) : null}

      <Box
        position="absolute"
        inset={0}
        bgGradient="linear(to-t, rgba(0,0,0,0.55) 0%, transparent 42%)"
        pointerEvents="none"
        zIndex={1}
        aria-hidden
      />
      <Text
        position="absolute"
        right="6px"
        bottom="6px"
        zIndex={2}
        py="0.2rem"
        px="0.45rem"
        fontSize="0.7rem"
        fontWeight={700}
        color="#000"
        bg={C.orange}
        borderRadius="2px"
        letterSpacing="0.02em"
      >
        {formatViewCount(v.viewCount ?? 0)}
      </Text>
    </Box>
  );
}
