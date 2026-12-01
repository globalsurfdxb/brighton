"use client";

import { createContext, useContext, useEffect, useState } from "react";

type VisitLinkState = {
  href: string | null;
  setHref: (href: string | null) => void;
  title: string | null;
  setTitle: (title: string | null) => void;
};

const VisitLinkContext = createContext<VisitLinkState>({
  href: null,
  setHref: () => {},
  title: null,
  setTitle: () => {},
});

export const useAdminVisitLink = () => useContext(VisitLinkContext).href;
export const useAdminPageTitle = () => useContext(VisitLinkContext).title;

export function AdminVisitLinkProvider({ children }: { children: React.ReactNode }) {
  const [href, setHref] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  return (
    <VisitLinkContext.Provider value={{ href, setHref, title, setTitle }}>
      {children}
    </VisitLinkContext.Provider>
  );
}

export default function AdminVisitLink({ href }: { href: string }) {
  const { setHref } = useContext(VisitLinkContext);
  useEffect(() => {
    setHref(href);
    return () => setHref(null);
  }, [href, setHref]);
  return null;
}

export function AdminPageTitle({ title }: { title: string }) {
  const { setTitle } = useContext(VisitLinkContext);
  useEffect(() => {
    setTitle(title.trim() || null);
    return () => setTitle(null);
  }, [title, setTitle]);
  return null;
}
