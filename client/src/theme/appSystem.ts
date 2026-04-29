import { createSystem, defaultConfig } from "@chakra-ui/react";
import { C } from "./colors";

export const appSystem = createSystem(defaultConfig, {
  globalCss: {
    html: { colorScheme: "dark" },
    body: {
      bg: C.bg,
      color: C.text,
      fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
      lineHeight: 1.45,
      margin: 0,
      minHeight: "100vh",
    },
    "#root": { minHeight: "100vh" },
    "*, *::before, *::after": { boxSizing: "border-box" },
    a: { color: "inherit", textDecoration: "none" },
    "button, [role='button']": { cursor: "pointer", fontFamily: "inherit" },
    "input, textarea, select": { fontFamily: "inherit" },
    "::selection": {
      background: C.orange,
      color: "#000",
    },
  },
});
