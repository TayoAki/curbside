import type { ReactNode } from 'react';

/** Phones keep the tab app; the desktop workspace lives in WebShell.web.tsx. */
export function WebShell({ children }: { children: ReactNode }) {
  return children;
}
