import { useMemo } from "react";
import { Box, Button, Flex } from "@chakra-ui/react";
import { C } from "@/theme/colors";

type Props = {
  page: number;
  totalPages: number;
  onPage: (p: number) => void;
  loading?: boolean;
};

function buildPageList(total: number, current: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const out: (number | "ellipsis")[] = [];
  const add = (n: number | "ellipsis") => {
    if (out[out.length - 1] === "ellipsis" && n === "ellipsis") return;
    out.push(n);
  };

  add(1);
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) add("ellipsis");
  for (let p = left; p <= right; p++) add(p);
  if (right < total - 1) add("ellipsis");
  add(total);
  return out;
}

export function PagePagination({ page, totalPages, onPage, loading }: Props) {
  const nums = useMemo(() => buildPageList(totalPages, page), [totalPages, page]);

  if (totalPages <= 1) return null;

  const edgeProps = {
    py: { base: "0.4rem", md: "0.45rem" },
    px: { base: "0.65rem", md: "0.85rem" },
    fontSize: { base: "0.8rem", md: "0.85rem" },
    fontWeight: 600,
    borderRadius: C.radius,
    border: `1px solid ${C.border}`,
    bg: C.surface2,
    color: C.text,
    h: "auto" as const,
    minH: 0,
    _disabled: { opacity: 0.45, cursor: "not-allowed" },
    _hover: { borderColor: C.orange, color: C.orange },
  };

  const numBase = {
    minW: { base: "2rem", md: "2.25rem" },
    py: { base: "0.4rem", md: "0.45rem" },
    px: { base: "0.45rem", md: "0.5rem" },
    fontSize: { base: "0.8rem", md: "0.85rem" },
    fontWeight: 600,
    borderRadius: C.radius,
    border: `1px solid ${C.border}`,
    h: "auto" as const,
    minH: 0,
  };

  return (
    <Flex
      as="nav"
      aria-label="Номера страниц"
      wrap="wrap"
      align="center"
      justify="center"
      gap={{ base: "0.4rem 0.5rem", md: "0.5rem 0.75rem" }}
      mt={{ base: 5, md: 6 }}
      py={3}
    >
      <Button type="button" disabled={loading || page <= 1} onClick={() => onPage(page - 1)} {...edgeProps}>
        Назад
      </Button>
      <Flex as="ul" listStyleType="none" m={0} p={0} wrap="wrap" align="center" justify="center" gap="0.25rem">
        {nums.map((item, i) =>
          item === "ellipsis" ? (
            <Box as="li" key={`e-${i}`} px="0.15rem" color={C.mutedDark} fontSize="0.85rem" userSelect="none" aria-hidden>
              …
            </Box>
          ) : (
            <Box as="li" key={item}>
              <Button
                type="button"
                disabled={loading}
                aria-current={item === page ? "page" : undefined}
                {...numBase}
                {...(item === page
                  ? { bg: C.orange, borderColor: C.orange, color: "#000", cursor: "default" as const }
                  : { bg: C.surface2, color: C.muted, _hover: { borderColor: C.orange, color: C.orange } })}
                onClick={() => onPage(item)}
              >
                {item}
              </Button>
            </Box>
          )
        )}
      </Flex>
      <Button type="button" disabled={loading || page >= totalPages} onClick={() => onPage(page + 1)} {...edgeProps}>
        Вперёд
      </Button>
    </Flex>
  );
}
