'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Heart, PackageSearch, ShoppingBag, User } from 'lucide-react';
import type { CategoryNode } from '@/lib/api/shell-data';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { cn } from '@/lib/utils';

export interface MobileCategoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryNode[];
  storeName: string;
}

function MobileCategoryBranch({
  nodes,
  depth = 0,
  onNavigate,
}: {
  nodes: CategoryNode[];
  depth?: number;
  onNavigate: () => void;
}) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  function toggle(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <ul className={cn(depth > 0 && 'ml-3 border-l border-border/70 pl-2')}>
      {nodes.map((node) => {
        const hasChildren = Boolean(node.children && node.children.length > 0);
        const isExpanded = Boolean(expandedIds[node.id]);

        return (
          <li key={node.id}>
            <div className="flex min-h-11 items-center justify-between gap-1">
              <Link
                href={`/categories/${encodeURIComponent(node.slug)}`}
                prefetch={false}
                onClick={onNavigate}
                className={cn(
                  'flex min-h-11 flex-1 items-center rounded-md px-2 text-sm transition-colors hover:bg-mint hover:text-forest',
                  depth === 0 ? 'font-medium text-foreground' : 'text-muted-foreground'
                )}
              >
                {node.name}
              </Link>

              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggle(node.id)}
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.name}`}
                  className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-mint hover:text-foreground"
                >
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 transition-transform duration-150',
                      isExpanded && 'rotate-180'
                    )}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>

            {hasChildren && isExpanded ? (
              <MobileCategoryBranch
                nodes={node.children!}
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

export function MobileCategoryDrawer({
  open,
  onOpenChange,
  categories,
  storeName,
}: MobileCategoryDrawerProps) {
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        data-testid="mobile-category-drawer"
        className="w-[85vw] max-w-xs overflow-y-auto p-0"
      >
        <SheetHeader className="border-b border-border px-4 py-3.5">
          <SheetTitle className="font-display text-lg font-extrabold text-foreground">
            {storeName}
          </SheetTitle>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 p-4">
          <nav aria-label="Mobile categories">
            <p className="mb-2 px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Categories
            </p>
            {categories.length > 0 ? (
              <MobileCategoryBranch nodes={categories} onNavigate={close} />
            ) : (
              <p className="px-2 py-2 text-sm text-muted-foreground">
                No categories available yet.
              </p>
            )}
          </nav>

          <div className="border-t border-border pt-4">
            <p className="mb-2 px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Quick Links
            </p>
            <ul className="space-y-1">
              <li>
                <Link
                  href="/track-order"
                  onClick={close}
                  className="flex min-h-11 items-center gap-3 rounded-md px-2 text-sm font-medium text-foreground hover:bg-mint hover:text-forest"
                >
                  <PackageSearch className="h-4 w-4" aria-hidden="true" />
                  <span>Track Order</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/wishlist"
                  prefetch={false}
                  onClick={close}
                  className="flex min-h-11 items-center gap-3 rounded-md px-2 text-sm font-medium text-foreground hover:bg-mint hover:text-forest"
                >
                  <Heart className="h-4 w-4" aria-hidden="true" />
                  <span>Wishlist</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/cart"
                  prefetch={false}
                  onClick={close}
                  className="flex min-h-11 items-center gap-3 rounded-md px-2 text-sm font-medium text-foreground hover:bg-mint hover:text-forest"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>Cart</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  prefetch={false}
                  onClick={close}
                  className="flex min-h-11 items-center gap-3 rounded-md px-2 text-sm font-medium text-foreground hover:bg-mint hover:text-forest"
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  <span>Sign in / Register</span>
                </Link>
              </li>
            </ul>
          </div>

          <div className="mt-auto border-t border-border pt-4">
            <p className="mb-2 px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Appearance
            </p>
            <ThemeToggle variant="segmented" className="w-full justify-between" />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
