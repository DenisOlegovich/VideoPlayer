import { Outlet, useOutletContext } from "react-router-dom";
import type { AppOutletContext } from "@/components/Layout";
import { VideoLibraryProvider } from "@/context/VideoLibraryContext";

export function LibraryShell() {
  const { libraryFilters } = useOutletContext<AppOutletContext>();
  return (
    <VideoLibraryProvider filters={libraryFilters}>
      <Outlet />
    </VideoLibraryProvider>
  );
}
