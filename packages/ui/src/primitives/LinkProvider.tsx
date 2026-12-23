'use client';
import { createContext, useContext } from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { LinkComponentProps } from './types';

export type LinkConfig = {
  /** Web: the router's link component, such as next/link. */
  component?: ComponentType<LinkComponentProps>;
  /** How to go to an href from code. Native links use it too. */
  navigate?: (href: string) => void;
};
const LinkContext = createContext<LinkConfig>({});

/** Lets the library render links without depending on a router. */
export function LinkProvider({ children, ...config }: LinkConfig & { children: ReactNode }) {
  return <LinkContext.Provider value={config}>{children}</LinkContext.Provider>;
}
export const useLinkConfig = (): LinkConfig => useContext(LinkContext);

/** Go to a place in the app from code, such as after saving. */
export function useNavigate(): (href: string) => void {
  const { navigate } = useContext(LinkContext);
  return navigate ?? (() => {});
}
