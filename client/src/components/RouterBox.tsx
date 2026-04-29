import { Box, type BoxProps } from "@chakra-ui/react";
import { Link, type LinkProps } from "react-router-dom";

/** Chakra `Box` as React Router `Link` — Chakra polymorphic props omit `to`. */
export function RouterBox(props: BoxProps & LinkProps) {
  return <Box as={Link} {...(props as unknown as BoxProps)} />;
}
