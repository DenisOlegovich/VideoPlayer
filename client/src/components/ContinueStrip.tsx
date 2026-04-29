import { useEffect, useState } from "react";
import { Box, Heading, Text } from "@chakra-ui/react";
import { listContinue, mediaUrl, type ContinueItem } from "@/api";
import { useAuth } from "@/auth/AuthContext";
import { RouterBox } from "@/components/RouterBox";
import { C } from "@/theme/colors";

export function ContinueStrip() {
  const { token } = useAuth();
  const [rows, setRows] = useState<ContinueItem[]>([]);

  useEffect(() => {
    if (!token) {
      setRows([]);
      return;
    }
    void (async () => {
      try {
        setRows(await listContinue());
      } catch {
        setRows([]);
      }
    })();
  }, [token]);

  if (!token || rows.length === 0) return null;

  return (
    <Box as="section" mb={6} aria-label="Продолжить просмотр">
      <Heading as="h2" size="sm" mb="0.65rem" color={C.muted}>
        Продолжить просмотр
      </Heading>
      <Box as="ul" listStyleType="none" m={0} p={0} display="flex" gap={3} overflowX="auto" pb={1}>
        {rows.map((r) => (
          <Box key={r.id} as="li" flex="0 0 160px">
            <RouterBox to={`/watch/${r.id}`} className="group" display="flex" flexDirection="column" gap="0.35rem">
              <Box
                aspectRatio="16/9"
                borderRadius={C.radiusLg}
                bgImage="linear-gradient(160deg, #2a2a2a, #0a0a0a)"
                bgSize="cover"
                bgPos="center"
                border={`1px solid ${C.border}`}
                style={
                  r.thumb_filename
                    ? { backgroundImage: `url(${mediaUrl(r.thumb_filename)})` }
                    : undefined
                }
              />
              <Text fontSize="0.78rem" fontWeight={600} color={C.text} lineClamp={2} _groupHover={{ color: C.orange }}>
                {r.title}
              </Text>
            </RouterBox>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
