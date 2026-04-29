import { useCallback, useMemo, useState } from "react";
import { Box, Heading, Input, Text, chakra } from "@chakra-ui/react";
import { uploadVideo } from "@/api";
import { captureVideoFrameJpeg } from "@/captureVideoThumb";
import { DenisSelect, type DenisSelectItem } from "@/components/DenisSelect";
import { VIDEO_CATEGORIES } from "@/videoCategories";
import { C } from "@/theme/colors";

const FileInput = chakra("input");

type Props = { onUploaded: () => void };

export function UploadPanel({ onUploaded }: Props) {
  const uploadCategoryItems = useMemo<DenisSelectItem[]>(
    () => [
      { value: "", label: "Выберите категорию" },
      ...VIDEO_CATEGORIES.map((c) => ({ value: c.slug, label: c.label })),
    ],
    []
  );

  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (file: File) => {
      setError(null);
      if (!title.trim()) {
        setError("Укажите название видео");
        return;
      }
      if (!tags.trim()) {
        setError("Выберите категорию");
        return;
      }
      setBusy(true);
      try {
        const thumb = await captureVideoFrameJpeg(file);
        await uploadVideo(file, title, thumb, tags);
        setTitle("");
        setTags("");
        onUploaded();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Ошибка загрузки");
      } finally {
        setBusy(false);
      }
    },
    [title, tags, onUploaded]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const f = e.dataTransfer.files[0];
      if (f?.type.startsWith("video/")) void send(f);
      else setError("Выберите видеофайл");
    },
    [send]
  );

  const onPick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (f) void send(f);
    },
    [send]
  );

  const fieldStyle = {
    w: "100%",
    maxW: "480px",
    mb: "0.75rem",
    py: "0.55rem",
    px: "0.75rem",
    borderRadius: C.radius,
    border: `1px solid ${C.border}`,
    bg: C.bg,
    color: C.text,
    fontSize: "0.875rem",
    _placeholder: { color: C.mutedDark },
    _focusVisible: { outline: "none", borderColor: C.orange, boxShadow: `0 0 0 1px ${C.orangeGlow}` },
  };

  return (
    <Box
      as="section"
      id="upload"
      aria-label="Загрузка видео"
      mb={8}
      p={5}
      bg={C.surface}
      border={`1px solid ${C.border}`}
      borderRadius={C.radiusLg}
    >
      <Heading as="h2" size="md" mb={4} display="flex" alignItems="center" gap={2} color={C.text}>
        <Box w="4px" h="1em" bg={C.orange} borderRadius="2px" aria-hidden />
        Загрузить видео
      </Heading>
      <Input
        type="text"
        placeholder="Название ролика *"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={busy}
        required
        maxLength={200}
        aria-required
        {...fieldStyle}
      />
      <Box as="label" display="block" w="100%" maxW="480px" mb={3}>
        <Text display="block" mb="0.35rem" fontSize="0.75rem" fontWeight={600} color={C.muted} textTransform="uppercase" letterSpacing="0.04em">
          Категория *
        </Text>
        <DenisSelect
          w="100%"
          maxW="480px"
          items={uploadCategoryItems}
          value={tags}
          onValueChange={setTags}
          disabled={busy}
          triggerBg={C.bg}
          placeholder="Выберите категорию"
        />
      </Box>
      <Box
        as="label"
        position="relative"
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        gap="0.35rem"
        minH="120px"
        p={5}
        border="2px dashed"
        borderColor={drag ? C.orange : "#444"}
        borderRadius={C.radiusLg}
        bg={C.bg}
        transition="border-color 0.15s, box-shadow 0.15s"
        cursor="pointer"
        boxShadow={drag ? `inset 0 0 0 1px ${C.orangeGlow}` : undefined}
        _hover={{ borderColor: C.orange, boxShadow: `inset 0 0 0 1px ${C.orangeGlow}` }}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
      >
        <FileInput
          type="file"
          accept="video/*"
          position="absolute"
          inset={0}
          w="100%"
          h="100%"
          opacity={0}
          cursor="pointer"
          onChange={onPick}
          disabled={busy}
        />
        <Text fontWeight={600} textAlign="center" fontSize="0.9rem" color={C.textDim}>
          {busy ? "Загрузка…" : "Перетащите файл сюда или нажмите для выбора"}
        </Text>
        <Text fontSize="0.75rem" color={C.mutedDark} textTransform="uppercase" letterSpacing="0.06em">
          До 500 МБ · только видео
        </Text>
      </Box>
      {error ? (
        <Text mt={3} color={C.danger} fontSize="0.875rem">
          {error}
        </Text>
      ) : null}
    </Box>
  );
}
