import "server-only";
import type { ReactNode } from "react";
import { pageWork } from "./auth";
export function withWorkspacePage<P>(page: (props: P) => ReactNode | Promise<ReactNode>) {
  return async function WorkspacePage(props: P) { return pageWork(() => page(props)); };
}
