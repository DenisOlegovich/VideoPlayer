import { Box, Heading, Text } from "@chakra-ui/react";
import { ContinueStrip } from "@/components/ContinueStrip";
import { PagePagination } from "@/components/PagePagination";
import { VideoGrid } from "@/components/VideoGrid";
import { useVideoLibrary } from "@/context/VideoLibraryContext";
import { C } from "@/theme/colors";

export function RecommendedPage() {
  const { items, loading, err, page, totalPages, setPage } = useVideoLibrary();

  return (
    <>
      <Heading as="h1" size="lg" mb={5} display="flex" alignItems="center" gap={2} color={C.text}>
        <Box w="4px" h="1.1em" bg={C.orange} borderRadius="2px" aria-hidden />
        Рекомендуемое
      </Heading>
      <ContinueStrip />
      {err ? (
        <Text color={C.danger} mb={4} fontSize="0.875rem">
          {err}
        </Text>
      ) : null}
      {loading && items.length === 0 ? (
        <Text color={C.muted} fontSize="0.875rem">
          Загрузка…
        </Text>
      ) : (
        <>
          <VideoGrid videos={items} showDelete={false} />
          <PagePagination page={page} totalPages={totalPages} onPage={setPage} loading={loading} />
        </>
      )}
    </>
  );
}
