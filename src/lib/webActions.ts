// What a website visitor can do: send a request (contact / measurement / quote, with a pending appointment),
// sign up for the newsletter, place an order. Plain store logic, run in the browser for the demo and on the
// server when the site runs on the TERSUN server (there the visitor never sees other people's data).
import type { DbStore, InquiryInput, PlaceOrderInput } from '@/store/db';
import type { Lang, Order } from '@/lib/types';
import { readRules, webSlot } from '@/admin/components/appointments/rules';

const MEASURE_SERVICE = 'sv-mjerenje';

export interface WebRequestInput {
  inquiry: InquiryInput;
  /** Measurement requests: the preferred day (YYYY-MM-DD) books a pending appointment when a slot is free */
  day?: string;
}

export interface WebRequestResult {
  inquiryId: string;
  slot?: { start: string; durationMin: number };
}

type Get = () => DbStore;

/**
 * A request from the site. A measurement request with a preferred date also books a PENDING appointment
 * (10:00, or the next free slot that day) linked to the inquiry. Closed / full day → no booking; the team
 * schedules it by hand.
 */
export function webRequest(get: Get, input: WebRequestInput): WebRequestResult {
  const inq = get().addInquiry(input.inquiry);
  if (input.inquiry.type !== 'measurement' || !input.day) return { inquiryId: inq.id };
  const st = get();
  const service = st.services.find((x) => x.id === MEASURE_SERVICE) ?? st.services.find((x) => x.location === 'onsite');
  if (!service) return { inquiryId: inq.id };
  const slot = webSlot(input.day, service, { bookings: st.bookings, services: st.services, rules: readRules(st.settings) });
  if (!slot?.staffId) return { inquiryId: inq.id };
  const { name, phone, email, city, service: label, message } = input.inquiry;
  const res = st.addBooking({
    serviceId: service.id,
    staffId: slot.staffId,
    customerName: name,
    phone,
    ...(email ? { email } : {}),
    ...(city ? { city } : {}),
    start: slot.start,
    location: service.location ?? 'onsite',
    inquiryId: inq.id,
    note: [label, message === '—' ? '' : message].filter(Boolean).join(' — ') || undefined,
    status: 'pending',
  });
  if (!res.ok) return { inquiryId: inq.id };
  // addBooking marks the inquiry as scheduled + seen — a web request must stay new/unseen in the inbox.
  get().updateInquiry(inq.id, { status: 'new', seen: false, scheduledAt: res.booking.start });
  return { inquiryId: inq.id, slot: { start: res.booking.start, durationMin: res.booking.durationMin } };
}

/** Newsletter sign-ups land in CMS → Contacts (one entry per address). */
export function newsletter(get: Get, email: string, lang: Lang) {
  const known = get().inquiries.some((q) => q.service === 'Newsletter' && q.email?.toLowerCase() === email.toLowerCase());
  if (known) return;
  get().addInquiry({
    type: 'contact',
    name: 'Newsletter',
    phone: '',
    email,
    service: 'Newsletter',
    message: `Newsletter sign-up from the website footer: ${email} (${lang.toUpperCase()})`,
  });
}

export function webOrder(get: Get, input: PlaceOrderInput): Order {
  return get().placeOrder(input);
}
