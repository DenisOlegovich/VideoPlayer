import { useEffect, useState } from "react";
import { Box, Heading, Text } from "@chakra-ui/react";
import { useLocation } from "react-router-dom";
import { ContinueStrip } from "@/components/ContinueStrip";
import { PagePagination } from "@/components/PagePagination";
import { UploadPanel } from "@/components/UploadPanel";
import { VideoGrid } from "@/components/VideoGrid";
import { useAuth } from "@/auth/AuthContext";
import { useVideoLibrary } from "@/context/VideoLibraryContext";
import { RouterBox } from "@/components/RouterBox";
import { C } from "@/theme/colors";

export function MyVideosPage() {
  const { user, token } = useAuth();
  const { items, loading, err, load, page, totalPages, setPage, onDelete } = useVideoLibrary();
  const [uploadCount, setUploadCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (location.hash !== "#upload") return;
    const el = document.getElementById("upload");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash, location.pathname]);

  return (
    <>
      <Heading as="h1" size="lg" mb={5} display="flex" alignItems="center" gap={2} color={C.text}>
        <Box w="4px" h="1.1em" bg={C.orange} borderRadius="2px" aria-hidden />
        Мои видео
      </Heading>
      <Text mb={5} fontSize="0.875rem" color={C.muted} maxW="640px">
        {!token ? (
          <>
            <RouterBox to="/login" color={C.orange} fontWeight={600} textDecoration="underline" textUnderlineOffset="2px" _hover={{ color: C.orangeHover }}>
              Войдите
            </RouterBox>
            , чтобы видеть свои ролики и загружать новые. Или откройте{" "}
            <RouterBox to="/" color={C.orange} fontWeight={600} textDecoration="underline" textUnderlineOffset="2px" _hover={{ color: C.orangeHover }}>
              Рекомендуемое
            </RouterBox>
            .
          </>
        ) : (
          <>
            Загрузка и удаление только ваших файлов. Также в{" "}
            <RouterBox to="/" color={C.orange} fontWeight={600} textDecoration="underline" textUnderlineOffset="2px" _hover={{ color: C.orangeHover }}>
              Рекомендуемое
            </RouterBox>
            .
          </>
        )}
      </Text>
      <ContinueStrip />
      {token ? (
        <UploadPanel
          onUploaded={() => {
            setUploadCount((c) => c + 1);
            void load();
          }}
        />
      ) : null}
      {uploadCount > 0 ? (
        <Text mb={4} fontSize="0.8rem" color={C.muted}>
          Успешных загрузок за сессию: {uploadCount}
        </Text>
      ) : null}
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
          <VideoGrid videos={items} onDelete={onDelete} showDelete={Boolean(token && user)} />
          <PagePagination page={page} totalPages={totalPages} onPage={setPage} loading={loading} />
        </>
      )}
    </>
  );
}
