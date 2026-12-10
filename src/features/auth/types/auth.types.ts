import type { CustomerSessionUser } from '@/store/slices/auth-session.slice';

export interface AuthTokenResponse {
  accessToken: string;
  user?: CustomerSessionUser;
}

export interface PendingGuestIntent {
  type: 'wishlist';
  variantId: string;
  productSlug: string;
  expiresAt: number;
}

