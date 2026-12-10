'use client';

import type { ReactNode } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

export interface ListingFilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}

export function ListingFilterSheet({
  open,
  onOpenChange,
  children,
}: ListingFilterSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        data-testid="mobile-filter-sheet"
        className="w-[85vw] max-w-xs overflow-y-auto p-5"
      >
        <SheetHeader className="mb-4 p-0">
          <SheetTitle className="font-display text-lg font-bold text-foreground">
            Filter Products
          </SheetTitle>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  );
}
