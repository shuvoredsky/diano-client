'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Heart, MapPin, Package, User } from 'lucide-react';
import { useAuth } from '@/features/auth/components/auth-provider';
import { accountApi } from '@/features/account/api/account-api';
import { MoneyText } from '@/components/shared/money-text';
import { DateText } from '@/components/shared/date-text';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function AccountDashboardPage() {
  const { user } = useAuth();
  const ordersQuery = useQuery({
    queryKey: ['account', 'orders', 1],
    queryFn: () => accountApi.getOrders(1, 3),
  });

  const recentOrders = ordersQuery.data?.data ?? [];

  return (
    <div className="space-y-6" data-testid="account-dashboard">
      <div className="rounded-2xl border border-border bg-card p-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
          Welcome back, {user?.name ?? 'Customer'}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{user?.email}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { href: '/account/orders', label: 'Orders', icon: Package },
          { href: '/account/addresses', label: 'Addresses', icon: MapPin },
          { href: '/account/wishlist', label: 'Wishlist', icon: Heart },
          { href: '/account/profile', label: 'Profile', icon: User },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm font-semibold text-foreground transition-colors hover:border-forest hover:bg-mint"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-mint text-mint-foreground">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>{label}</span>
          </Link>
        ))}
      </div>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-foreground">Recent Orders</h2>
          <Link
            href="/account/orders"
            className="text-xs font-semibold text-forest hover:underline dark:text-primary"
          >
            View all →
          </Link>
        </div>

        {ordersQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : recentOrders.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have not placed any orders yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {recentOrders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link
                    href={`/account/orders/${encodeURIComponent(order.id)}`}
                    className="font-mono text-sm font-bold text-foreground hover:text-forest"
                  >
                    {order.orderNumber}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    <DateText date={order.createdAt} />
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="secondary">{order.status}</Badge>
                  <MoneyText amount={order.totalAmount} className="text-sm font-bold" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

