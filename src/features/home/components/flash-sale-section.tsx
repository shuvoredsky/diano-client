import { getActiveFlashSales } from '../api/home-api';
import { FlashSaleCountdown } from './flash-sale-countdown';

export async function FlashSaleSection() {
  const sales = await getActiveFlashSales();
  const active = sales[0];
  if (!active) return null;
  return <FlashSaleCountdown sale={active} />;
}
