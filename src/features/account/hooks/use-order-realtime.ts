'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { getAccessToken } from '@/lib/auth/token-store';
import { useAuth } from '@/features/auth/components/auth-provider';

export interface OrderStatusSocketPayload {
  id: string;
  type: 'order:status';
  orderNumber: string;
  status: string;
  summary?: string;
  timestamp?: string;
}

export interface PaymentStatusSocketPayload {
  id: string;
  type: 'payment:status';
  paymentId: string;
  status: string;
  summary?: string;
  timestamp?: string;
}

/**
 * Connects a single Socket.IO client ONLY on authenticated account order pages.
 * Never connects for guests; closes cleanly on unmount or logout.
 */
export function useOrderRealtime(enabled = true) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || !isAuthenticated) return;
    const token = getAccessToken();
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
    if (!token || !socketUrl) return;

    const socket: Socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
    });

    socket.on('order:status', (payload: OrderStatusSocketPayload) => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: ['account', 'order'] });
      toast.info(
        payload.summary || `Order ${payload.orderNumber} status updated to ${payload.status}`
      );
    });

    socket.on('payment:status', (payload: PaymentStatusSocketPayload) => {
      void queryClient.invalidateQueries({ queryKey: ['account', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: ['account', 'order'] });
      toast.info(payload.summary || `Payment status updated to ${payload.status}`);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [enabled, isAuthenticated, queryClient]);
}

