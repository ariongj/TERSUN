// Website visitor actions. In the browser demo they run on this device's data; on the TERSUN server they are
// sent to the server, which prices, numbers and stores them (visitors never receive other people's data).
import { useDb, type PlaceOrderInput } from './db';
import { api, SERVER_MODE } from '@/lib/sync/api';
import { newsletter, webOrder, webRequest, type WebRequestInput, type WebRequestResult } from '@/lib/webActions';
import type { Lang, Order } from '@/lib/types';

export async function sendOrder(input: PlaceOrderInput): Promise<Order> {
  if (!SERVER_MODE) return webOrder(useDb.getState, input);
  const { order } = await api<{ order: Order }>('/api/public/order', { body: input });
  // kept on this device for the confirmation page
  useDb.setState((s) => ({ orders: [order, ...s.orders.filter((o) => o.id !== order.id)] }));
  return order;
}

export async function sendRequest(input: WebRequestInput): Promise<WebRequestResult> {
  if (!SERVER_MODE) return webRequest(useDb.getState, input);
  return api<WebRequestResult>('/api/public/request', { body: input });
}

export async function sendNewsletter(email: string, lang: Lang): Promise<void> {
  if (!SERVER_MODE) return newsletter(useDb.getState, email, lang);
  await api('/api/public/newsletter', { body: { email, lang } });
}
