import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ChakraProvider } from "@chakra-ui/react";
import { App } from "./App";
import { AuthProvider } from "@/auth/AuthContext";
import { appSystem } from "@/theme/appSystem";

/** Снять устаревший SW обложек (`media-sw.js`), если остался после отката. */
if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      if (reg.active?.scriptURL?.includes("media-sw")) void reg.unregister();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ChakraProvider value={appSystem}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </ChakraProvider>
  </StrictMode>
);
