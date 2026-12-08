'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { CategoryNode } from '@/lib/api/shell-data';
import { cn } from '@/lib/utils';

export interface CategoryMegaMenuProps {
  categories: CategoryNode[];
}

function RecursiveSubtree({
  nodes,
  parentPath,
  depth = 1,
  onNavigate,
}: {
  nodes: CategoryNode[];
  parentPath: string;
  depth?: number;
  onNavigate: () => void;
}) {
  if (nodes.length === 0) return null;

  return (
    <ul
      className={cn(
        depth === 1 ? 'grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4' : 'mt-1.5 space-y-1 border-l border-border/60 pl-3'
      )}
    >
      {nodes.map((node) => {
        const hasChildren = Boolean(node.children && node.children.length > 0);
        const nodeHref = `${parentPath}/${encodeURIComponent(node.slug)}`;
        return (
          <li key={node.id} className="min-w-0">
            <Link
              href={nodeHref}
              onClick={onNavigate}
              className={cn(
                'group inline-flex max-w-full items-center gap-1 rounded-sm py-0.5 transition-colors hover:text-forest',
                depth === 1
                  ? 'text-sm font-semibold text-foreground'
                  : 'text-xs text-muted-foreground hover:text-foreground'
              )}
            >
              <span className="truncate">{node.name}</span>
              {hasChildren && depth > 1 ? (
                <ChevronRight
                  className="h-3 w-3 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              ) : null}
            </Link>

            {hasChildren ? (
              <RecursiveSubtree
                nodes={node.children!}
                parentPath={nodeHref}
                depth={depth + 1}
                onNavigate={onNavigate}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function CategoryMegaMenu({ categories }: CategoryMegaMenuProps) {
  const pathname = usePathname();
  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);
  const [hasEverOpened, setHasEverOpened] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const openedByHoverRef = useRef(false);

  const activeCategory = categories.find((cat) => cat.id === openCategoryId) ?? null;

  useEffect(() => {
    if (!openCategoryId) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenCategoryId(null);
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenCategoryId(null);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [openCategoryId]);

  if (categories.length === 0) {
    return null;
  }

  function handleOpen(id: string) {
    setHasEverOpened(true);
    if (openCategoryId !== id) {
      openedByHoverRef.current = true;
    }
    setOpenCategoryId(id);
  }

  function handleToggle(id: string) {
    setHasEverOpened(true);
    const wasHoverOpened = openedByHoverRef.current;
    openedByHoverRef.current = false;
    setOpenCategoryId((prev) => {
      if (prev === id && wasHoverOpened) {
        return id;
      }
      return prev === id ? null : id;
    });
  }

  return (
    <nav
      ref={navRef}
      aria-label="Product categories"
      onMouseLeave={() => setOpenCategoryId(null)}
      className="relative hidden border-t border-border/70 bg-background md:block"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <ul className="flex items-center gap-1 overflow-x-auto py-1">
          {categories.map((cat) => {
            const hasChildren = Boolean(cat.children && cat.children.length > 0);
            const isOpen = openCategoryId === cat.id;
            const rootHref = `/categories/${encodeURIComponent(cat.slug)}`;
            const isActive = pathname === rootHref || pathname?.startsWith(`${rootHref}/`);

            return (
              <li
                key={cat.id}
                onMouseEnter={() => {
                  if (hasChildren) {
                    handleOpen(cat.id);
                  } else {
                    setOpenCategoryId(null);
                  }
                }}
                className="shrink-0"
              >
                {hasChildren ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`mega-panel-${cat.id}`}
                    data-testid={`mega-trigger-${cat.slug}`}
                    onClick={() => handleToggle(cat.id)}
                    className={cn(
                      'inline-flex h-10 cursor-pointer items-center gap-1 rounded-md px-3 text-sm font-medium transition-colors',
                      isOpen || isActive
                        ? 'bg-mint text-forest dark:text-primary'
                        : 'text-foreground hover:bg-mint/60 hover:text-forest'
                    )}
                  >
                    <span>{cat.name}</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-150',
                        isOpen && 'rotate-180'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <Link
                    href={rootHref}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-10 items-center rounded-md px-3 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-mint text-forest dark:text-primary'
                        : 'text-foreground hover:bg-mint/60 hover:text-forest'
                    )}
                  >
                    {cat.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Lazy-mounted mega-menu panel: stays unmounted until first user interaction */}
      {hasEverOpened && activeCategory && activeCategory.children && activeCategory.children.length > 0 ? (
        <div
          id={`mega-panel-${activeCategory.id}`}
          role="region"
          aria-label={`${activeCategory.name} subcategories`}
          data-testid="mega-menu-panel"
          className="absolute inset-x-0 top-full z-[var(--z-dropdown)] border-b border-border bg-card shadow-[var(--shadow-lg)]"
        >
          <div className="mx-auto max-w-7xl px-6 py-6">
            <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
              <Link
                href={`/categories/${encodeURIComponent(activeCategory.slug)}`}
                onClick={() => setOpenCategoryId(null)}
                className="font-display text-base font-bold text-foreground hover:text-forest"
              >
                All {activeCategory.name}
              </Link>
              <Link
                href={`/categories/${encodeURIComponent(activeCategory.slug)}`}
                onClick={() => setOpenCategoryId(null)}
                className="text-xs font-semibold text-forest hover:underline dark:text-primary"
              >
                Shop all →
              </Link>
            </div>

            <RecursiveSubtree
              nodes={activeCategory.children}
              parentPath={`/categories/${encodeURIComponent(activeCategory.slug)}`}
              onNavigate={() => setOpenCategoryId(null)}
            />
          </div>
        </div>
      ) : null}
    </nav>
  );
}
