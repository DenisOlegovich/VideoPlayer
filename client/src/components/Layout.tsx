import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  Text,
  VStack,
  chakra,
} from "@chakra-ui/react";
import { DenisSelect, type DenisSelectItem } from "@/components/DenisSelect";
import { RouterBox } from "@/components/RouterBox";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";
import { listNotifications, markAllNotificationsRead, markNotificationRead, type NotificationDto } from "@/api";
import { defaultLibraryFilters, type LibraryFilters } from "@/libraryFilters";
import { VIDEO_CATEGORIES } from "@/videoCategories";
import { C } from "@/theme/colors";

const SORT_SELECT_ITEMS: DenisSelectItem[] = [
  { value: "newest", label: "Сначала новые" },
  { value: "oldest", label: "Сначала старые" },
  { value: "popular", label: "По просмотрам" },
  { value: "title", label: "По названию" },
];

export type AppOutletContext = {
  libraryFilters: LibraryFilters;
  setLibraryFilters: React.Dispatch<React.SetStateAction<LibraryFilters>>;
};

const FilterLabel = chakra("label");

const navLinkSx = (active: boolean) => ({
  flexShrink: 0,
  whiteSpace: "nowrap",
  py: { base: "0.55rem", md: "0.65rem" },
  px: { base: "0.4rem", md: "0.5rem" },
  fontSize: { base: "0.8125rem", md: "0.875rem" },
  fontWeight: 600,
  color: active ? C.orange : C.muted,
  borderBottom: "3px solid",
  borderColor: active ? C.orange : "transparent",
  mb: "-1px",
  transition: "color 0.12s",
  _hover: { color: C.text },
});

export function Layout() {
  const categorySelectItems = useMemo<DenisSelectItem[]>(
    () => [
      { value: "", label: "Все категории" },
      ...VIDEO_CATEGORIES.map((c) => ({ value: c.slug, label: c.label })),
    ],
    []
  );

  const [localSearch, setLocalSearch] = useState("");
  const [libraryFilters, setLibraryFilters] = useState<LibraryFilters>(defaultLibraryFilters);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationDto[]>([]);
  const loc = useLocation();
  const showFilters = loc.pathname === "/" || loc.pathname === "/my";
  const { user, logout, token } = useAuth();

  const ctx = useMemo<AppOutletContext>(
    () => ({
      libraryFilters,
      setLibraryFilters,
    }),
    [libraryFilters]
  );

  const applySearch = () => {
    setLibraryFilters((f) => ({ ...f, searchQuery: localSearch.trim() }));
  };

  const openNotifs = async () => {
    setNotifOpen((o) => !o);
    if (!token) return;
    try {
      setNotifs(await listNotifications());
    } catch {
      setNotifs([]);
    }
  };

  const readOne = async (id: string) => {
    await markNotificationRead(id);
    setNotifs((n) => n.map((x) => (x.id === id ? { ...x, read_at: new Date().toISOString() } : x)));
  };

  const readAll = async () => {
    await markAllNotificationsRead();
    setNotifs((n) => n.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })));
  };

  return (
    <Flex direction="column" minH="100vh" bg={C.bg}>
      <Box as="header" bg={C.header} borderBottom="1px solid #1a1a1a" position="relative">
        <Flex
          maxW="1400px"
          mx="auto"
          px={{ base: 3, md: 4 }}
          py="0.55rem"
          align="center"
          gap={{ base: "0.55rem", md: 4 }}
          wrap={{ md: "wrap" }}
          display={{ base: "grid", md: "flex" }}
          gridTemplateColumns={{ base: "1fr auto", md: "none" }}
          gridTemplateAreas={{
            base: '"logo actions" "search search"',
            md: "none",
          }}
        >
          <RouterBox
            to="/"
            aria-label="На главную"
            display="flex"
            alignItems="baseline"
            fontWeight={800}
            fontSize={{ base: "1.2rem", md: "1.35rem" }}
            letterSpacing="-0.04em"
            flexShrink={0}
            textTransform="lowercase"
            gridArea={{ base: "logo", md: "auto" }}
          >
            <Text as="span" color={C.text}>
              Denis
            </Text>
            <Text as="span" color={C.orange} ml="1px">
              Hub
            </Text>
          </RouterBox>

          <HStack
            flex={{ md: 1 }}
            minW={{ md: "180px" }}
            maxW={{ base: "none", md: "520px" }}
            w={{ base: "100%", md: "auto" }}
            mx={{ base: 0, md: "auto" }}
            gap={0}
            gridArea={{ base: "search", md: "auto" }}
          >
            <Input
              type="search"
              flex={1}
              minW={0}
              py="0.5rem"
              px="0.75rem"
              border={`1px solid ${C.border}`}
              borderRight="none"
              borderLeftRadius={C.radius}
              borderRightRadius={0}
              bg={C.surface2}
              color={C.text}
              fontSize="0.875rem"
              placeholder="Поиск по названию…"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applySearch()}
              aria-label="Поиск"
              autoComplete="off"
              _placeholder={{ color: C.mutedDark }}
              _focusVisible={{
                outline: "none",
                borderColor: C.orange,
                boxShadow: `inset 0 0 0 1px ${C.orange}`,
              }}
            />
            <Button
              type="button"
              px={4}
              border={`1px solid ${C.orange}`}
              borderLeftRadius={0}
              borderRightRadius={C.radius}
              bg={C.orange}
              color="#000"
              fontWeight={700}
              fontSize="0.8rem"
              whiteSpace="nowrap"
              onClick={applySearch}
              aria-label="Найти"
              _hover={{ bg: C.orangeHover }}
            >
              Найти
            </Button>
          </HStack>

          <HStack
            flexShrink={0}
            justify={{ base: "flex-end", md: "flex-end" }}
            flexWrap={{ base: "nowrap", md: "wrap" }}
            gap="0.35rem 0.65rem"
            gridArea={{ base: "actions", md: "auto" }}
          >
            {token ? (
              <Box position="relative">
                <IconButton
                  type="button"
                  variant="ghost"
                  aria-label="Уведомления"
                  fontSize="1.1rem"
                  onClick={() => void openNotifs()}
                >
                  🔔
                </IconButton>
                {notifs.some((n) => !n.read_at) ? (
                  <Box
                    position="absolute"
                    top="4px"
                    right="6px"
                    w="7px"
                    h="7px"
                    bg={C.orange}
                    borderRadius="full"
                  />
                ) : null}
              </Box>
            ) : null}
            {user ? (
              <>
                <Text
                  fontSize="0.8rem"
                  color={C.muted}
                  maxW="120px"
                  overflow="hidden"
                  textOverflow="ellipsis"
                  whiteSpace="nowrap"
                  py="0.15rem"
                >
                  {user.displayName}
                </Text>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  color={C.muted}
                  fontWeight={600}
                  fontSize="0.8rem"
                  onClick={() => void logout()}
                  _hover={{ color: C.orange, bg: "transparent" }}
                >
                  Выйти
                </Button>
              </>
            ) : (
              <>
                <RouterBox
                  to="/login"
                  fontSize="0.8rem"
                  fontWeight={600}
                  color={C.muted}
                  py="0.4rem"
                  px="0.55rem"
                  borderRadius={C.radius}
                  _hover={{ color: C.orange }}
                >
                  Вход
                </RouterBox>
                <RouterBox
                  to="/register"
                  fontSize="0.8rem"
                  fontWeight={600}
                  color={C.muted}
                  py="0.4rem"
                  px="0.55rem"
                  borderRadius={C.radius}
                  _hover={{ color: C.orange }}
                >
                  Регистрация
                </RouterBox>
              </>
            )}
          </HStack>
        </Flex>

        {notifOpen && token ? (
          <Box maxW="1400px" mx="auto" px={{ base: 3, md: 4 }} pb={3}>
            <Flex justify="space-between" align="center" py="0.35rem" fontSize="0.85rem" color={C.muted}>
              <Text>Уведомления</Text>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                color={C.muted}
                fontWeight={600}
                fontSize="0.8rem"
                onClick={() => void readAll()}
                _hover={{ color: C.orange, bg: "transparent" }}
              >
                Прочитать все
              </Button>
            </Flex>
            <VStack
              as="ul"
              align="stretch"
              gap={0}
              listStyleType="none"
              m={0}
              p={0}
              maxH="280px"
              overflowY="auto"
              border={`1px solid ${C.border}`}
              borderRadius={C.radiusLg}
              bg={C.surface}
            >
              {notifs.length === 0 ? (
                <Box as="li" p={4} color={C.muted} fontSize="0.85rem">
                  Пока пусто
                </Box>
              ) : (
                notifs.map((n) => (
                  <Box as="li" key={n.id} borderBottom="1px solid #222" _last={{ borderBottom: "none" }}>
                    <Button
                      type="button"
                      variant="ghost"
                      w="100%"
                      h="auto"
                      py="0.65rem"
                      px="0.75rem"
                      justifyContent="flex-start"
                      textAlign="left"
                      borderRadius={0}
                      color={C.text}
                      fontWeight="normal"
                      onClick={() => {
                        if (!n.read_at) void readOne(n.id);
                      }}
                      _hover={{ bg: "#2a2a2a" }}
                    >
                      <VStack align="start" gap="0.2rem" w="100%">
                        <Text as="strong" fontWeight="bold">
                          {n.title}
                        </Text>
                        {n.body ? (
                          <Text fontSize="0.8rem" color={C.muted}>
                            {n.body}
                          </Text>
                        ) : null}
                        <Text fontSize="0.7rem" color={C.mutedDark}>
                          {n.created_at}
                        </Text>
                      </VStack>
                    </Button>
                  </Box>
                ))
              )}
            </VStack>
          </Box>
        ) : null}
      </Box>

      <Box as="nav" bg={C.navBar} borderBottom="1px solid #1f1f1f" overflowX="auto" aria-label="Разделы">
        <Flex
          maxW="1400px"
          mx="auto"
          px={{ base: 3, md: 4 }}
          align="center"
          gap="0.25rem"
          minH="40px"
          w="max-content"
          minW="100%"
        >
          <NavLink to="/" end style={{ textDecoration: "none" }}>
            {({ isActive }) => (
              <Box as="span" display="inline-block" {...navLinkSx(isActive)}>
                Рекомендуемое
              </Box>
            )}
          </NavLink>
          <Box
            flexShrink={0}
            w="1px"
            h="18px"
            bg="#444"
            mx={{ base: "0.2rem", md: "0.35rem" }}
            aria-hidden
          />
          <NavLink to="/my" style={{ textDecoration: "none" }}>
            {({ isActive }) => (
              <Box as="span" display="inline-block" {...navLinkSx(isActive)}>
                Мои видео
              </Box>
            )}
          </NavLink>
          <Box
            flexShrink={0}
            w="1px"
            h="18px"
            bg="#444"
            mx={{ base: "0.2rem", md: "0.35rem" }}
            aria-hidden
          />
          <NavLink to="/feed" style={{ textDecoration: "none" }}>
            {({ isActive }) => (
              <Box as="span" display="inline-block" {...navLinkSx(isActive)}>
                Подписки
              </Box>
            )}
          </NavLink>
        </Flex>
      </Box>

      {showFilters ? (
        <Box bg="#141414" borderBottom="1px solid #222">
          <Flex
            maxW="1400px"
            mx="auto"
            px={{ base: 3, md: 4 }}
            py="0.6rem"
            wrap="wrap"
            gap="0.65rem 1rem"
            align="flex-end"
          >
            <VStack align="stretch" gap="0.2rem">
              <FilterLabel
                htmlFor="layout-sort"
                fontSize="0.7rem"
                color={C.muted}
                textTransform="uppercase"
                letterSpacing="0.04em"
              >
                Сортировка
              </FilterLabel>
              <DenisSelect
                id="layout-sort"
                w="auto"
                minW="12.5rem"
                items={SORT_SELECT_ITEMS}
                value={libraryFilters.sort}
                onValueChange={(sort) => setLibraryFilters((f) => ({ ...f, sort }))}
              />
            </VStack>
            <VStack align="stretch" gap="0.2rem">
              <FilterLabel
                htmlFor="layout-cat"
                fontSize="0.7rem"
                color={C.muted}
                textTransform="uppercase"
                letterSpacing="0.04em"
              >
                Категория
              </FilterLabel>
              <DenisSelect
                id="layout-cat"
                minW="14rem"
                items={categorySelectItems}
                value={libraryFilters.tagsInput}
                onValueChange={(tagsInput) => setLibraryFilters((f) => ({ ...f, tagsInput }))}
              />
            </VStack>
            <Button
              type="button"
              mb="1px"
              py="0.4rem"
              px="0.75rem"
              fontSize="0.8rem"
              fontWeight={600}
              borderRadius={C.radius}
              border={`1px solid ${C.border}`}
              bg="transparent"
              color={C.muted}
              onClick={() => {
                setLibraryFilters(defaultLibraryFilters());
                setLocalSearch("");
              }}
              _hover={{ color: C.orange, borderColor: C.orange }}
            >
              Сброс
            </Button>
          </Flex>
        </Box>
      ) : null}

      <Box as="main" flex={1} w="100%" maxW="1400px" mx="auto" py={{ base: "1rem", md: "1.25rem" }} px={{ base: 3, md: 4 }} pb={{ base: "1.5rem", md: "2rem" }}>
        <Outlet context={ctx} />
      </Box>

      <Box as="footer" mt="auto" borderTop="1px solid #222" bg={C.header} py={{ base: "1rem", md: "1.25rem" }} px={{ base: 3, md: 4 }} pb={{ base: "1.25rem", md: "1.5rem" }}>
        <Box maxW="1400px" mx="auto">
          <Flex
            direction={{ base: "column", md: "row" }}
            wrap="wrap"
            align={{ base: "flex-start", md: "center" }}
            justify="space-between"
            gap="1rem 1.5rem"
          >
            <RouterBox
              to="/"
              aria-label="DenisHub на главную"
              display="inline-flex"
              alignItems="baseline"
              fontWeight={800}
              fontSize="1.1rem"
              letterSpacing="-0.03em"
              textTransform="lowercase"
            >
              <Text as="span" color={C.text}>
                Denis
              </Text>
              <Text as="span" color={C.orange} ml="1px">
                Hub
              </Text>
            </RouterBox>
            <HStack as="nav" wrap="wrap" gap="0.5rem 1.25rem" aria-label="Разделы в подвале">
              <RouterBox to="/" fontSize="0.85rem" fontWeight={600} color={C.muted} _hover={{ color: C.orange }}>
                Рекомендуемое
              </RouterBox>
              <RouterBox to="/my" fontSize="0.85rem" fontWeight={600} color={C.muted} _hover={{ color: C.orange }}>
                Мои видео
              </RouterBox>
              <RouterBox to="/feed" fontSize="0.85rem" fontWeight={600} color={C.muted} _hover={{ color: C.orange }}>
                Подписки
              </RouterBox>
            </HStack>
          </Flex>
          <Text mt={4} pt={4} borderTop="1px solid #1a1a1a" fontSize="0.75rem" color={C.mutedDark} lineHeight={1.4}>
            © 2026 DenisHub · видеоплатформа
          </Text>
        </Box>
      </Box>
    </Flex>
  );
}
