import { api } from '@/lib/api/browser-client';
import { API_ENDPOINTS } from '@/lib/api/endpoints';
import { getAccessToken } from '@/lib/auth/token-store';
import type {
  ConsentPreference,
  CustomerAddress,
  CustomerOrderDetail,
  CustomerOrderSummary,
  CustomerProfile,
  CustomerReturnItem,
  LoginHistoryEntry,
  ReturnReason,
} from '../types/account.types';

export const accountApi = {
  getProfile: () =>
    api.get<CustomerProfile>(API_ENDPOINTS.ACCOUNT.PROFILE).then((r) => r.data),

  updateProfile: (payload: Partial<CustomerProfile>) =>
    api.patch<CustomerProfile>(API_ENDPOINTS.ACCOUNT.PROFILE, payload).then((r) => r.data),

  getAddresses: () =>
    api.get<CustomerAddress[]>(API_ENDPOINTS.ACCOUNT.ADDRESSES).then((r) => r.data),

  createAddress: (payload: Omit<CustomerAddress, 'id'>) =>
    api.post<CustomerAddress>(API_ENDPOINTS.ACCOUNT.ADDRESSES, payload).then((r) => r.data),

  updateAddress: (id: string, payload: Partial<Omit<CustomerAddress, 'id'>>) =>
    api.patch<CustomerAddress>(API_ENDPOINTS.ACCOUNT.ADDRESS_BY_ID(id), payload).then((r) => r.data),

  deleteAddress: (id: string) =>
    api.delete<unknown>(API_ENDPOINTS.ACCOUNT.ADDRESS_BY_ID(id)).then((r) => r.data),

  getConsents: () =>
    api.get<ConsentPreference[]>(API_ENDPOINTS.ACCOUNT.CONSENTS).then((r) => r.data),

  updateConsents: (consents: ConsentPreference[]) =>
    api.patch<ConsentPreference[]>(API_ENDPOINTS.ACCOUNT.CONSENTS, { consents }).then((r) => r.data),

  getLoginHistory: () =>
    api.get<LoginHistoryEntry[]>(API_ENDPOINTS.AUTH.LOGIN_HISTORY).then((r) => r.data),

  requestDataExport: () =>
    api.post<unknown>(API_ENDPOINTS.ACCOUNT.DATA_EXPORT, {}).then((r) => r.data),

  deleteAccount: () =>
    api.post<unknown>(API_ENDPOINTS.ACCOUNT.DELETE_ACCOUNT, {}).then((r) => r.data),

  getOrders: (page = 1, limit = 10) =>
    api.get<CustomerOrderSummary[]>(API_ENDPOINTS.ORDERS.ROOT, { params: { page, limit } }),

  getOrderById: (id: string) =>
    api.get<CustomerOrderDetail>(API_ENDPOINTS.ORDERS.BY_ID(id)).then((r) => r.data),

  cancelOrder: (id: string, reason?: string) =>
    api.post<CustomerOrderDetail>(API_ENDPOINTS.ORDERS.CANCEL(id), { reason }).then((r) => r.data),

  getReturnReasons: () =>
    api.get<ReturnReason[]>(API_ENDPOINTS.ORDERS.RETURN_REASONS).then((r) => r.data),

  createReturn: (orderId: string, payload: { reasonId: string; note?: string }) =>
    api.post<CustomerReturnItem>(API_ENDPOINTS.ORDERS.RETURNS(orderId), payload).then((r) => r.data),

  getMyReturns: () =>
    api.get<CustomerReturnItem[]>(API_ENDPOINTS.ORDERS.MY_RETURNS).then((r) => r.data),

  async downloadOrderInvoice(orderId: string, orderNumber: string): Promise<void> {
    const token = getAccessToken();
    const res = await fetch(`/api/proxy${API_ENDPOINTS.ORDERS.INVOICE(orderId)}`, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error('Unable to download invoice');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DIANO-Invoice-${orderNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

