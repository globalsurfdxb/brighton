"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  CornerDownLeft,
  EyeOff,
  FileText,
  FolderKanban,
  Loader2,
  Newspaper,
  Package,
  Search,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useAdminSearch } from "@/app/hooks/useAdminSearch";
import type { AdminSearchItemType } from "@/app/types/search";
import { guardNavigation } from "./UnsavedLeaveGuard";

const TYPE_ICON: Record<AdminSearchItemType, LucideIcon> = {
  Page: FileText,
  Product: Package,
  Project: FolderKanban,
  Blog: BookOpen,
  News: Newspaper,
  Service: Briefcase,
};

export default function AdminSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [isMac, setIsMac] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const openRef = useRef(open);

  const { results, status, load } = useAdminSearch(query);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const openPalette = () => {
    setOpen(true);
    load(true);
  };

  const closePalette = () => {
    setOpen(false);
    setQuery("");
    setActive(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (openRef.current) {
          setOpen(false);
          setQuery("");
          setActive(0);
        } else {
          setOpen(true);
          load(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [load]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (href: string) => {
    closePalette();
    if (!guardNavigation(href)) router.push(href);
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") closePalette();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      go(results[active].href);
    }
  };

  const hasQuery = query.trim().length >= 2;

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        title={`Search (${isMac ? "⌘" : "Ctrl+"}K)`}
        aria-label="Search the CMS"
        className={cn(
          "group flex h-10 cursor-pointer items-center gap-2.5 rounded-full border border-secondary/70 bg-cream-background/60 px-4 text-[13px] text-description-color shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-primary/30 hover:bg-white hover:text-primary hover:shadow-[0_4px_14px_-8px_rgba(0,0,0,0.25)]",
          className,
        )}
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate text-left">
          Search products, codes, pages…
        </span>
        <kbd className="shrink-0 rounded-md border border-secondary/70 bg-white px-1.5 py-0.5 font-sans text-[10.5px] text-description-color">
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-start justify-center bg-[#111]/50 px-4 pt-[12vh] backdrop-blur-sm"
            onMouseDown={(e) => e.target === e.currentTarget && closePalette()}
            role="dialog"
            aria-modal="true"
            aria-label="Search the CMS"
          >
            <div className="w-full max-w-[640px] overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.55)]">
              <div className="flex items-center gap-3 border-b border-secondary/50 px-5">
                <Search className="h-4 w-4 shrink-0 text-description-color" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onInputKeyDown}
                  placeholder="Search products, codes, projects, blogs, news, pages…"
                  className="h-14 flex-1 bg-transparent text-[15px] text-primary outline-none placeholder:text-description-color/60"
                  role="combobox"
                  aria-expanded={results.length > 0}
                  aria-controls="admin-search-results"
                  aria-activedescendant={
                    results[active] ? `admin-search-${active}` : undefined
                  }
                />
                {status === "loading" && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-description-color" />
                )}
                <kbd className="rounded-md border border-secondary/70 bg-cream-background/60 px-1.5 py-0.5 text-[10.5px] text-description-color">
                  Esc
                </kbd>
              </div>

              <ul
                ref={listRef}
                id="admin-search-results"
                role="listbox"
                className="max-h-[min(440px,60vh)] overflow-y-auto p-2"
              >
                {results.map((item, i) => {
                  const Icon = TYPE_ICON[item.type] ?? FileText;
                  const isActive = i === active;
                  return (
                    <li
                      key={`${item.href}-${i}`}
                      id={`admin-search-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={isActive}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item.href)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                        isActive && "bg-cream-background",
                      )}
                    >
                      <span
                        className={cn(
                          "relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border transition-colors",
                          isActive
                            ? "border-primary bg-primary text-white"
                            : "border-secondary/60 bg-cream-background/60 text-description-color",
                        )}
                      >
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt=""
                            fill
                            sizes="40px"
                            className="bg-white object-cover"
                          />
                        ) : (
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-[14px] font-medium text-primary">
                            {item.title}
                          </span>
                          {item.isHidden && (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-700 ring-1 ring-amber-200">
                              <EyeOff className="h-3 w-3" />
                              Hidden
                            </span>
                          )}
                        </span>
                        {item.description && (
                          <span className="truncate text-[12px] text-description-color">
                            {item.description}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-description-color/70">
                        {item.type}
                      </span>
                      <CornerDownLeft
                        className={cn(
                          "h-3.5 w-3.5 shrink-0 text-description-color",
                          isActive ? "opacity-100" : "opacity-0",
                        )}
                      />
                    </li>
                  );
                })}

                {results.length === 0 && (
                  <li className="px-3 py-10 text-center text-[13px] text-description-color">
                    {status === "error"
                      ? "Search is unavailable right now. Close and try again."
                      : !hasQuery
                        ? "Type at least 2 characters to search products, product and accessory codes, projects, blogs, news, services and admin pages."
                        : status === "ready"
                          ? `No results for “${query.trim()}”`
                          : "Loading…"}
                  </li>
                )}
              </ul>

              <div className="flex items-center gap-4 border-t border-secondary/50 bg-cream-background/50 px-5 py-2.5 text-[11px] text-description-color">
                <span>↑ ↓ to navigate</span>
                <span>↵ to open</span>
                <span>Esc to close</span>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
