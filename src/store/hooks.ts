import { useCallback, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import { useDb } from './db';
import { useUi } from './ui';
import { activeShippingRule, priceCart } from '@/lib/pricing';
import { discountCustomer, isPublic, isSellable } from '@/lib/crm';
import { lt } from '@/i18n';
import { activePlacements } from '@/lib/offers';
import { collectionProducts } from '@/lib/collections';
import { can, type Action, type Module } from '@/lib/permissions';
import type { DeliveryMethod, PlacementPosition, Product } from '@/lib/types';

export const useSettings = () => useDb((s) => s.settings);

export function useCategories() {
  const cats = useDb((s) => s.categories);
  return useMemo(() => [...cats].sort((a, b) => a.order - b.order), [cats]);
}

/** Active (published) products only — what the storefront shows. */
export function useActiveProducts() {
  const products = useDb((s) => s.products);
  return useMemo(() => products.filter(isPublic), [products]);
}

export function useProduct(idOrSlug: string | undefined): Product | undefined {
  return useDb((s) => s.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug));
}

/** Order value from which delivery is free — from the live automatic rule; null when there is none (paused in the CMS). */
export function useFreeShippingFrom(): number | null {
  const discounts = useDb((s) => s.discounts);
  return useMemo(() => {
    const rule = activeShippingRule(discounts);
    return rule ? (rule.minimum.type === 'amount' ? rule.minimum.value : 0) : null;
  }, [discounts]);
}

/** A product whose address was changed in the CMS with "redirect the old address": its current slug. */
export function useMovedProductSlug(oldSlug: string | undefined): string | undefined {
  return useDb((s) => (oldSlug ? (s.products.find((p) => isPublic(p) && (p as Product & { redirects?: string[] }).redirects?.includes(oldSlug))?.slug ?? undefined) : undefined));
}

export function useCategory(idOrSlug: string | undefined) {
  return useDb((s) => s.categories.find((c) => c.id === idOrSlug || c.slug === idOrSlug));
}

/**
 * Priced cart for the current shopper (storefront language): automatic discounts + the codes the
 * shopper entered (useUi().codes), evaluated by the discount engine (lib/discounts.ts).
 */
export function useCart(opts: { delivery?: DeliveryMethod; city?: string; customer?: { email?: string; phone?: string } } = {}) {
  const { cart, lang, codes } = useUi(useShallow((s) => ({ cart: s.cart, lang: s.lang, codes: s.codes })));
  const { products, settings, discounts, collections, orders, segments } = useDb(
    useShallow((s) => ({ products: s.products, settings: s.settings, discounts: s.discounts, collections: s.collections, orders: s.orders, segments: s.segments })),
  );
  // only what can still be bought online: a product the CMS took offline or made "on request" drops out (see useCartCleanup)
  const sellable = useMemo(() => products.filter(isSellable), [products]);
  const customer = useMemo(() => discountCustomer(orders, segments, opts.customer), [orders, segments, opts.customer]);
  return useMemo(
    () => priceCart(cart, sellable, settings, { lang, codes, discounts, collections, delivery: opts.delivery, city: opts.city, customer }),
    [cart, sellable, settings, lang, codes, discounts, collections, opts.delivery, opts.city, customer],
  );
}

/**
 * Removes cart lines whose product no longer exists or can no longer be bought online (taken offline in the CMS,
 * or switched to "price on request"), and tells the shopper once. Mounted once, in the site layout.
 */
export function useCartCleanup(message: (name: string) => string) {
  const cart = useUi((s) => s.cart);
  const remove = useUi((s) => s.removeFromCart);
  const products = useDb((s) => s.products);
  const lang = useUi((s) => s.lang);
  useEffect(() => {
    for (const item of cart) {
      const p = products.find((x) => x.id === item.productId);
      if (p && isSellable(p)) continue;
      remove(item.key);
      if (p) toast(message(lt(p.name, lang)));
    }
  }, [cart, products, remove, lang, message]);
}

/** Live placements (slides / banners / announcement bar) for a storefront position. */
export function usePlacements(position: PlacementPosition) {
  const placements = useDb((s) => s.placements);
  const offers = useDb((s) => s.offers);
  return useMemo(() => activePlacements(placements, position, offers), [placements, offers, position]);
}

/** Products of a collection (by id or slug), storefront-visible only, sorted per collection. */
export function useCollection(idOrSlug: string | undefined) {
  const collections = useDb((s) => s.collections);
  const products = useDb((s) => s.products);
  return useMemo(() => {
    const collection = collections.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
    return { collection, products: collection ? collectionProducts(collection, products, { publicOnly: true }) : [] };
  }, [collections, products, idOrSlug]);
}

/** Permission check for the current demo admin role. */
export function useCan() {
  const role = useUi((s) => s.adminRole);
  return useCallback((module: Module, action: Action = 'view') => can(role, module, action), [role]);
}

/** The signed-in team member (server), or the staff member the current demo role acts as (first active staff with that role). */
export function useCurrentStaff() {
  const role = useUi((s) => s.adminRole);
  const user = useUi((s) => s.adminUser);
  const staff = useDb((s) => s.staff);
  return useMemo(
    () => (user ? (staff.find((m) => m.id === user.id) ?? { id: user.id, name: user.name, email: user.email, role: user.role, color: '#4a4a4a', active: true }) : (staff.find((m) => m.active && m.role === role) ?? staff.find((m) => m.role === 'owner') ?? null)),
    [staff, role, user],
  );
}

export function useCartCount() {
  return useUi((s) => s.cart.length);
}

/** Unseen orders + new inquiries (+ CMS v2 queues) — drives admin notification badges. */
export function useAdminBadges() {
  const orders = useDb((s) => s.orders);
  const inquiries = useDb((s) => s.inquiries);
  const returns = useDb((s) => s.returns);
  const bookings = useDb((s) => s.bookings);
  const drafts = useDb((s) => s.drafts);
  const quotes = useDb((s) => s.quotes);
  const role = useUi((s) => s.adminRole);
  const me = useCurrentStaff();
  return useMemo(
    () => ({
      newOrders: orders.filter((o) => !o.seen).length,
      newInquiries: inquiries.filter((q) => !q.seen).length,
      openReturns: returns.filter((r) => r.status === 'requested' || r.status === 'approved').length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      openDrafts: drafts.filter((d) => d.status !== 'converted').length,
      // offers waiting for the viewer: to approve (management), or approved / returned ones of their own (agents)
      quotesToDo: can(role, 'quotes', 'publish')
        ? quotes.filter((q) => q.status === 'pending').length
        : can(role, 'quotes', 'edit')
          ? quotes.filter((q) => q.owner === me?.id && (q.status === 'approved' || (q.status === 'draft' && q.approval?.decision === 'returned'))).length
          : 0,
    }),
    [orders, inquiries, returns, bookings, drafts, quotes, role, me],
  );
}
