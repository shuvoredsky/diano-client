'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User } from 'lucide-react';
import { useStorefrontAuth } from '@/lib/auth/storefront-auth';

export function AccountMenuDropdown() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useStorefrontAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative hidden sm:block">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-transparent text-foreground transition-colors hover:bg-mint hover:text-forest"
      >
        <User className="h-5 w-5" aria-hidden="true" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-48 rounded-xl border border-border bg-popover p-1.5 text-sm shadow-lg"
        >
          {isAuthenticated && user ? (
            <>
              <Link
                href="/account"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 font-medium text-foreground hover:bg-mint hover:text-forest"
              >
                {user.name} (Account)
              </Link>
              <Link
                href="/account/orders"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-foreground hover:bg-mint hover:text-forest"
              >
                My Orders
              </Link>
              <Link
                href="/account/wishlist"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-foreground hover:bg-mint hover:text-forest"
              >
                Wishlist
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setOpen(false);
                  await logout();
                  router.push('/');
                }}
                className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-destructive hover:bg-destructive/10"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 font-medium text-foreground hover:bg-mint hover:text-forest"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-foreground hover:bg-mint hover:text-forest"
              >
                Create account
              </Link>
              <Link
                href="/track-order"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-foreground hover:bg-mint hover:text-forest"
              >
                Track order
              </Link>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

