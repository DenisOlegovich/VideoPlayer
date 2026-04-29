import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Flex, Heading, HStack, Text, Textarea, chakra } from "@chakra-ui/react";
import { useParams } from "react-router-dom";
import {
  fetchVideo,
  listComments,
  mediaUrl,
  postComment,
  postProgress,
  registerVideoView,
  subscribe,
  subscriptionStatus,
  unsubscribe,
  voteVideo,
  type CommentDto,
  type VideoDto,
} from "@/api";
import { useAuth } from "@/auth/AuthContext";
import { RouterBox } from "@/components/RouterBox";
import { formatDate, formatViewsLabel } from "@/util";
import { C } from "@/theme/colors";

const VideoEl = chakra("video");

function qualityBtnProps(active: boolean) {
  return {
    py: "0.25rem",
    px: "0.55rem",
    fontSize: "0.75rem",
    borderRadius: C.radius,
    border: `1px solid ${active ? C.orange : C.border}`,
    bg: C.surface,
    color: active ? C.orange : C.text,
    h: "auto" as const,
    minH: 0,
  };
}

function voteBtnProps(active: boolean) {
  return {
    py: "0.35rem",
    px: "0.65rem",
    fontSize: "0.85rem",
    borderRadius: C.radius,
    border: `1px solid ${active ? C.orange : C.border}`,
    bg: C.surface,
    color: C.text,
    h: "auto" as const,
    minH: 0,
  };
}

export function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const { user, token } = useAuth();
  const [video, setVideo] = useState<VideoDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState<CommentDto[]>([]);
  const [commentText, setCommentText] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [quality, setQuality] = useState<string>("source");
  const lastProgress = useRef(0);
  const vidRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void (async () => {
      try {
        const v = await fetchVideo(id);
        if (cancelled) return;
        setVideo(v);
        try {
          const viewCount = await registerVideoView(id);
          if (!cancelled) {
            setVideo((prev) => (prev && prev.id === id ? { ...prev, viewCount } : prev));
          }
        } catch {
          /* */
        }
        const st = await subscriptionStatus(v.userId);
        if (!cancelled) setSubscribed(st.subscribed);
        setComments(await listComments(id));
      } catch {
        if (!cancelled) setError("Видео не найдено");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const src = useMemo(() => {
    if (!video) return "";
    if (quality === "source") return mediaUrl(video.filename);
    const q = video.qualities?.find((x) => x.label === quality);
    return q ? mediaUrl(q.filename) : mediaUrl(video.filename);
  }, [video, quality]);

  const onTimeUpdate = useCallback(() => {
    const el = vidRef.current;
    if (!el || !token || !id) return;
    const t = el.currentTime;
    if (Math.abs(t - lastProgress.current) < 3) return;
    lastProgress.current = t;
    void postProgress(id, t);
  }, [id, token]);

  const sendComment = async () => {
    if (!id || !commentText.trim()) return;
    try {
      const c = await postComment(id, commentText.trim());
      setComments((prev) => [...prev, c]);
      setCommentText("");
    } catch {
      /* */
    }
  };

  const onVote = async (value: 1 | -1 | 0) => {
    if (!id || !token) return;
    try {
      const r = await voteVideo(id, value);
      setVideo((prev) =>
        prev
          ? {
              ...prev,
              likeCount: r.likeCount,
              dislikeCount: r.dislikeCount,
              userVote: r.userVote,
            }
          : prev
      );
    } catch {
      /* */
    }
  };

  const toggleSub = async () => {
    if (!video?.userId || !token || video.userId === user?.id) return;
    try {
      if (subscribed) {
        await unsubscribe(video.userId);
        setSubscribed(false);
      } else {
        await subscribe(video.userId);
        setSubscribed(true);
      }
    } catch {
      /* */
    }
  };

  if (error || !id) {
    return (
      <Box maxW="1100px" mx="auto">
        <Text color={C.danger}>{error ?? "Неверная ссылка"}</Text>
        <RouterBox to="/my" display="inline-flex" alignItems="center" gap="0.35rem" mt={3} fontSize="0.8rem" fontWeight={600} textTransform="uppercase" letterSpacing="0.05em" color={C.muted} _hover={{ color: C.orange }}>
          ← Мои видео
        </RouterBox>
      </Box>
    );
  }

  if (!video) {
    return (
      <Box maxW="1100px" mx="auto">
        <Text color={C.muted}>Загрузка…</Text>
      </Box>
    );
  }

  const poster = video.thumbFilename ? mediaUrl(video.thumbFilename) : undefined;
  const isOwner = user?.id === video.userId;
  const canSub = token && !isOwner;

  return (
    <Box maxW="1100px" mx="auto">
      <RouterBox to="/my" display="inline-flex" alignItems="center" gap="0.35rem" mb={3} fontSize="0.8rem" fontWeight={600} textTransform="uppercase" letterSpacing="0.05em" color={C.muted} _hover={{ color: C.orange }}>
        ← Мои видео
      </RouterBox>
      {video.qualities && video.qualities.length > 0 ? (
        <Flex wrap="wrap" align="center" gap="0.35rem" mb={2}>
          <Text fontSize="0.8rem" color={C.muted}>
            Качество:
          </Text>
          <Button type="button" onClick={() => setQuality("source")} {...qualityBtnProps(quality === "source")}>
            Исходное
          </Button>
          {video.qualities.map((q) => (
            <Button key={q.label} type="button" onClick={() => setQuality(q.label)} {...qualityBtnProps(quality === q.label)}>
              {q.label}
            </Button>
          ))}
        </Flex>
      ) : null}
      <VideoEl
        ref={vidRef}
        key={src}
        w="100%"
        borderRadius={C.radiusLg}
        bg="#000"
        border="1px solid #222"
        boxShadow="0 8px 32px rgba(0,0,0,0.6)"
        controls
        playsInline
        preload="metadata"
        src={src}
        poster={poster}
        onTimeUpdate={onTimeUpdate}
      />
      <Heading as="h1" mt={4} mb="0.35rem" fontSize="1.25rem" fontWeight={700} color={C.text} lineHeight={1.3}>
        {video.title}
      </Heading>
      <HStack gap={2} flexWrap="wrap" m={0} fontSize="0.8rem" color={C.muted} align="center">
        <Box w="3px" h="14px" bg={C.orange} borderRadius="2px" flexShrink={0} />
        <Text as="span">
          {formatViewsLabel(video.viewCount ?? 0)} · {formatDate(video.createdAt)}
          {video.durationSeconds != null ? ` · ${Math.round(video.durationSeconds)} с` : ""}
          {video.authorDisplayName?.trim() ? (
            <>
              {" · "}
              <Text as="span" color={C.textDim}>
                {video.authorDisplayName.trim()}
              </Text>
            </>
          ) : null}
        </Text>
      </HStack>
      <Flex wrap="wrap" align="center" gap={2} my={3}>
        {token ? (
          <>
            <Button type="button" onClick={() => void onVote(video.userVote === 1 ? 0 : 1)} {...voteBtnProps(video.userVote === 1)}>
              👍 {video.likeCount}
            </Button>
            <Button type="button" onClick={() => void onVote(video.userVote === -1 ? 0 : -1)} {...voteBtnProps(video.userVote === -1)}>
              👎 {video.dislikeCount}
            </Button>
          </>
        ) : (
          <Text color={C.muted}>Войдите, чтобы голосовать</Text>
        )}
        {canSub ? (
          <Button
            type="button"
            py="0.35rem"
            px="0.75rem"
            fontSize="0.8rem"
            fontWeight={600}
            borderRadius={C.radius}
            border={`1px solid ${C.orange}`}
            bg="transparent"
            color={C.orange}
            h="auto"
            minH={0}
            onClick={() => void toggleSub()}
          >
            {subscribed ? "Отписаться" : "Подписаться"}
          </Button>
        ) : null}
      </Flex>
      {video.tags?.length ? (
        <Text fontSize="0.8rem" color={C.muted} m={0} mb={4}>
          Теги:{" "}
          {video.tags.map((t) => (
            <Box key={t} as="span" display="inline-block" mr="0.35rem" py="0.1rem" px="0.35rem" bg={C.surface2} borderRadius="4px">
              {t}
            </Box>
          ))}
        </Text>
      ) : null}

      <Box as="section" mt={6} pt={4} borderTop={`1px solid ${C.border}`} aria-label="Комментарии">
        <Heading as="h2" size="md" mb={3}>
          Комментарии
        </Heading>
        {token ? (
          <Flex direction="column" gap={2} mb={4}>
            <Textarea
              rows={3}
              w="100%"
              p={2}
              borderRadius={C.radius}
              border={`1px solid ${C.border}`}
              bg={C.surface}
              color={C.text}
              resize="vertical"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Написать комментарий…"
            />
            <Button
              type="button"
              alignSelf="flex-start"
              py="0.4rem"
              px="0.85rem"
              fontWeight={600}
              borderRadius={C.radius}
              border="none"
              bg={C.orange}
              color="#000"
              h="auto"
              minH={0}
              onClick={() => void sendComment()}
            >
              Отправить
            </Button>
          </Flex>
        ) : (
          <Text color={C.muted}>
            <RouterBox to="/login" color={C.orange} fontWeight={600} _hover={{ color: C.orangeHover }}>
              Войдите
            </RouterBox>
            , чтобы комментировать.
          </Text>
        )}
        <Box as="ul" listStyleType="none" m={0} p={0}>
          {comments.map((c) => (
            <Box as="li" key={c.id} py="0.65rem" borderBottom="1px solid #222">
              <Text as="strong">{c.authorDisplayName}</Text>
              <Text as="span" ml={2} fontSize="0.75rem" color={C.mutedDark}>
                {c.created_at}
              </Text>
              <Text mt="0.35rem" mb={0} fontSize="0.9rem" lineHeight={1.4}>
                {c.body}
              </Text>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
