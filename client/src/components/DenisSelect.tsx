import {
  autoUpdate,
  computePosition,
  offset,
  type Placement,
} from "@floating-ui/dom";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Box, chakra } from "@chakra-ui/react";
import { C } from "@/theme/colors";

const TriggerBtn = chakra("button");
const OptionBtn = chakra("button");

function ChevronDown({ size = "1.25rem" }: { size?: string }) {
  return (
    <Box
      as="span"
      display="inline-flex"
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
      color={C.muted}
      boxSize={size}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" aria-hidden>
        <path
          d="M6 9l6 6 6-6"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Box>
  );
}

export type DenisSelectItem = { label: string; value: string };

type Props = {
  id?: string;
  value: string;
  items: readonly DenisSelectItem[];
  onValueChange: (value: string) => void;
  disabled?: boolean;
  minW?: string;
  maxW?: string;
  w?: string;
  /** Фон кнопки-триггера */
  triggerBg?: string;
  placeholder?: string;
};

const GUTTER = 6;
const Z_DROPDOWN = 3200;

export function DenisSelect({
  id,
  value,
  items,
  onValueChange,
  disabled,
  minW,
  maxW,
  w,
  triggerBg = C.surface2,
  placeholder = "Выберите…",
}: Props) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const floatingRef = useRef<HTMLDivElement>(null);
  const focusListOnceRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const selectedLabel = useMemo(() => {
    const hit = items.find((i) => i.value === value);
    return hit?.label ?? placeholder;
  }, [items, value, placeholder]);

  const syncPosition = useCallback(async () => {
    const trigger = triggerRef.current;
    const floating = floatingRef.current;
    if (!trigger || !floating) return;

    const { width } = trigger.getBoundingClientRect();
    const result = await computePosition(trigger, floating, {
      placement: "bottom-start" as Placement,
      strategy: "fixed",
      middleware: [offset(GUTTER)],
    });

    Object.assign(floating.style, {
      position: "fixed",
      left: `${result.x}px`,
      top: `${result.y}px`,
      width: `${width}px`,
      zIndex: String(Z_DROPDOWN),
      visibility: "visible",
      pointerEvents: "auto",
    });

    if (!focusListOnceRef.current) {
      focusListOnceRef.current = true;
      floating.focus({ preventScroll: true });
    }
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const floating = floatingRef.current;
    if (!trigger || !floating) return;

    void syncPosition();
    const cleanup = autoUpdate(trigger, floating, () => {
      void syncPosition();
    }, {
      ancestorScroll: true,
      ancestorResize: true,
      elementResize: true,
      layoutShift: true,
    });
    return () => cleanup();
  }, [open, syncPosition]);

  useEffect(() => {
    if (!open) focusListOnceRef.current = false;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(
      0,
      items.findIndex((i) => i.value === value)
    );
    setHighlightedIndex(Number.isFinite(idx) && idx >= 0 ? idx : 0);
  }, [open, items, value]);

  useLayoutEffect(() => {
    if (!open) return;
    const root = floatingRef.current;
    if (!root) return;
    const el = root.querySelector("[data-highlighted]");
    if (!(el instanceof HTMLElement)) return;
    const elTop = el.offsetTop;
    const elBottom = elTop + el.offsetHeight;
    if (elTop < root.scrollTop) root.scrollTop = elTop;
    else if (elBottom > root.scrollTop + root.clientHeight) {
      root.scrollTop = elBottom - root.clientHeight;
    }
  }, [open, highlightedIndex]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || floatingRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  const selectIndex = (index: number) => {
    const item = items[index];
    if (!item) return;
    onValueChange(item.value);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const onTriggerKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(true);
    }
  };

  const onListKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }
    if (items.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((i) => (i + 1) % items.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((i) => (i - 1 + items.length) % items.length);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setHighlightedIndex(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setHighlightedIndex(items.length - 1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      selectIndex(highlightedIndex);
    }
  };

  return (
    <Box w={w} minW={minW} maxW={maxW} position="relative">
      <TriggerBtn
        ref={triggerRef}
        type="button"
        id={id}
        w="100%"
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        gap={3}
        bg={triggerBg}
        borderColor={C.border}
        color={C.text}
        borderRadius={C.radius}
        fontSize="0.875rem"
        minH="36px"
        px="0.75rem"
        py="0.25rem"
        borderWidth="1px"
        cursor={disabled ? "not-allowed" : "pointer"}
        opacity={disabled ? 0.55 : 1}
        _hover={disabled ? undefined : { borderColor: C.orange }}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          if (disabled) return;
          setOpen((o) => !o);
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <Box flex="1" minW={0} textAlign="start" lineClamp={1}>
          {selectedLabel}
        </Box>
        <ChevronDown size="1.35rem" />
      </TriggerBtn>

      {open &&
        createPortal(
          <Box
            ref={floatingRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            outline="none"
            position="fixed"
            left="0"
            top="0"
            visibility="hidden"
            pointerEvents="none"
            zIndex={Z_DROPDOWN}
            bg={C.surface}
            borderWidth="1px"
            borderColor={C.border}
            borderRadius={C.radiusLg}
            color={C.text}
            boxShadow="0 10px 40px rgba(0,0,0,0.55)"
            maxH="min(280px, 50dvh)"
            overflowY="auto"
            py={1}
            onKeyDown={onListKeyDown}
          >
            {items.map((item, index) => {
              const selected = item.value === value;
              const highlighted = index === highlightedIndex;
              return (
                <OptionBtn
                  key={item.value === "" ? "__empty__" : item.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  w="100%"
                  display="flex"
                  alignItems="center"
                  gap={3}
                  py={2}
                  px={3}
                  borderRadius={C.radius}
                  cursor="pointer"
                  border="none"
                  bg={highlighted ? C.surface2 : "transparent"}
                  color="inherit"
                  fontSize="0.875rem"
                  textAlign="start"
                  fontFamily="inherit"
                  data-highlighted={highlighted ? "" : undefined}
                  _hover={{ bg: C.surface2 }}
                  onPointerMove={() => setHighlightedIndex(index)}
                  onClick={() => selectIndex(index)}
                >
                  <Box w="1em" flexShrink={0} color={selected ? C.orange : "transparent"} aria-hidden>
                    ✓
                  </Box>
                  <Box flex="1">{item.label}</Box>
                </OptionBtn>
              );
            })}
          </Box>,
          document.body
        )}
    </Box>
  );
}
