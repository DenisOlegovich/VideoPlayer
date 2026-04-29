import { Box, Button, Text } from "@chakra-ui/react";
import type { VideoDto } from "@/api";
import { VideoGridCardPreview } from "@/components/VideoGridCardPreview";
import { RouterBox } from "@/components/RouterBox";
import { formatDate } from "@/util";
import { C } from "@/theme/colors";

type Props = {
  videos: VideoDto[];
  onDelete?: (id: string) => void;
  showDelete?: boolean;
};

export function VideoGrid({ videos, onDelete, showDelete = true }: Props) {
  if (videos.length === 0) {
    return (
      <Text
        as="p"
        my={8}
        py={8}
        px={4}
        color={C.muted}
        textAlign="center"
        fontSize="0.9rem"
        bg={C.surface}
        border="1px dashed"
        borderColor={C.border}
        borderRadius={C.radiusLg}
      >
        Нет роликов по запросу или библиотека пуста.{" "}
        <RouterBox to="/my#upload" color={C.orange} fontWeight={600} textDecoration="underline" textUnderlineOffset="2px" _hover={{ color: C.orangeHover }}>
          Загрузить видео
        </RouterBox>
      </Text>
    );
  }

  return (
    <Box
      as="ul"
      display="grid"
      gap="1rem 0.75rem"
      gridTemplateColumns="repeat(auto-fill, minmax(min(100%, 280px), 1fr))"
      listStyleType="none"
      m={0}
      p={0}
    >
      {videos.map((v) => (
        <Box key={v.id} as="li" borderRadius={C.radiusLg} bg="transparent" overflow="visible" display="flex" flexDirection="column">
          <RouterBox
            to={`/watch/${v.id}`}
            display="block"
            borderRadius={C.radiusLg}
            overflow="hidden"
            outline="2px solid transparent"
            outlineOffset="2px"
            transition="outline-color 0.15s"
            _hover={{ outlineColor: C.orange }}
            aria-label={v.title}
          >
            <VideoGridCardPreview video={v} />
          </RouterBox>
          <Box pt={2} display="flex" flexDirection="column" gap={1} flex={1}>
            <RouterBox
              to={`/watch/${v.id}`}
              fontWeight={600}
              fontSize="0.9rem"
              lineHeight={1.35}
              color={C.text}
              lineClamp={2}
              _hover={{ color: C.orange }}
            >
              {v.title}
            </RouterBox>
            <Box fontSize="0.75rem" color={C.muted} display="flex" alignItems="center" gap="0.35rem" flexWrap="wrap">
              {v.authorDisplayName?.trim() ? (
                <Text as="span" color={C.muted} fontWeight={500}>
                  {v.authorDisplayName.trim()}
                </Text>
              ) : null}
              {v.authorDisplayName?.trim() && v.tags?.length ? (
                <Box w="3px" h="3px" borderRadius="full" bg={C.mutedDark} flexShrink={0} aria-hidden />
              ) : null}
              {v.tags?.length ? (
                <Text as="span" color={C.mutedDark} maxW="140px" overflow="hidden" textOverflow="ellipsis" whiteSpace="nowrap">
                  {v.tags.slice(0, 3).join(" · ")}
                </Text>
              ) : null}
              {v.authorDisplayName?.trim() || v.tags?.length ? (
                <Box w="3px" h="3px" borderRadius="full" bg={C.mutedDark} flexShrink={0} aria-hidden />
              ) : null}
              <Text as="span">{formatDate(v.createdAt)}</Text>
            </Box>
            {showDelete && onDelete ? (
              <Button
                type="button"
                alignSelf="flex-start"
                mt="0.35rem"
                py="0.25rem"
                px="0.5rem"
                fontSize="0.7rem"
                fontWeight={600}
                textTransform="uppercase"
                letterSpacing="0.04em"
                border="none"
                borderRadius={C.radius}
                bg="transparent"
                color={C.mutedDark}
                h="auto"
                minH={0}
                onClick={() => onDelete(v.id)}
                _hover={{ color: C.danger, bg: "rgba(255, 77, 77, 0.1)" }}
              >
                Удалить
              </Button>
            ) : null}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
