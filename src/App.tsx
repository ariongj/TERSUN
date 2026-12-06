import { lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, ScrollRestoration, useLocation, type RouteObject } from 'react-router';
import { BASENAME } from '@/lib/paths';
import { Toaster, toast } from 'sonner';
import { SiteLayout } from '@/site/layout/SiteLayout';
import { useDb } from '@/store/db';
import { useUi } from '@/store/ui';
import { applyBrand, setAdminTheme } from '@/lib/color';
import { startCrossTabSync } from '@/store/sync';
import { defineDict } from '@/i18n';
import { RequirePerm } from '@/admin/layout/RequirePerm';
import type { Action, Module } from '@/lib/permissions';

// Storefront pages (eager — instant navigation)
import Home from '@/site/pages/Home';
import Shop from '@/site/pages/Shop';
import ProductPage from '@/site/pages/ProductPage';
import CartPage from '@/site/pages/CartPage';
import Checkout from '@/site/pages/Checkout';
import OrderSuccess from '@/site/pages/OrderSuccess';
import Services from '@/site/pages/Services';
import Projects from '@/site/pages/Projects';
import About from '@/site/pages/About';
import Contact from '@/site/pages/Contact';
import Blog from '@/site/pages/Blog';
import PostPage from '@/site/pages/PostPage';
import CmsPageView from '@/site/pages/CmsPageView';
import SearchPage from '@/site/pages/SearchPage';
import Wishlist from '@/site/pages/Wishlist';
import CollectionPage from '@/site/pages/CollectionPage';
import OfferPage from '@/site/pages/OfferPage';
import NotFound from '@/site/pages/NotFound';
import RouteError from '@/site/pages/RouteError';
import { SERVER_MODE } from '@/lib/sync/api';

// 3D builder (lazy — three.js is a separate bundle)
const Builder3DPage = lazy(() => import('@/site/builder3d/Builder3DPage'));

// CMS (lazy — separate bundle)
const AdminLayout = lazy(() => import('@/admin/layout/AdminLayout'));
const Login = lazy(() => import('@/admin/pages/Login'));
const Invoice = lazy(() => import('@/admin/pages/Invoice'));
// Overview, orders
const Dashboard = lazy(() => import('@/admin/pages/Dashboard'));
const Orders = lazy(() => import('@/admin/pages/Orders'));
const OrderDetail = lazy(() => import('@/admin/pages/OrderDetail'));
const DraftOrders = lazy(() => import('@/admin/pages/DraftOrders'));
const DraftOrderEdit = lazy(() => import('@/admin/pages/DraftOrderEdit'));
const Returns = lazy(() => import('@/admin/pages/Returns'));
// Products
const Products = lazy(() => import('@/admin/pages/Products'));
const ProductEdit = lazy(() => import('@/admin/pages/ProductEdit'));
const Collections = lazy(() => import('@/admin/pages/Collections'));
const CollectionEdit = lazy(() => import('@/admin/pages/CollectionEdit'));
const Categories = lazy(() => import('@/admin/pages/Categories'));
const Inventory = lazy(() => import('@/admin/pages/Inventory'));
const PurchaseOrders = lazy(() => import('@/admin/pages/PurchaseOrders'));
// Customers, growth, discounts
const Customers = lazy(() => import('@/admin/pages/Customers'));
const Segments = lazy(() => import('@/admin/pages/Segments'));
const Offers = lazy(() => import('@/admin/pages/Offers'));
const OfferEdit = lazy(() => import('@/admin/pages/OfferEdit'));
const Discounts = lazy(() => import('@/admin/pages/Discounts'));
const DiscountEdit = lazy(() => import('@/admin/pages/DiscountEdit'));
// Content
const Pages = lazy(() => import('@/admin/pages/Pages'));
const PageEdit = lazy(() => import('@/admin/pages/PageEdit'));
const Posts = lazy(() => import('@/admin/pages/Posts'));
const PostEdit = lazy(() => import('@/admin/pages/PostEdit'));
const ProjectsAdmin = lazy(() => import('@/admin/pages/ProjectsAdmin'));
const Menus = lazy(() => import('@/admin/pages/Menus'));
const ContentModels = lazy(() => import('@/admin/pages/ContentModels'));
const Media = lazy(() => import('@/admin/pages/Media'));
// Markets, analytics, contacts, appointments
const Markets = lazy(() => import('@/admin/pages/Markets'));
const Analytics = lazy(() => import('@/admin/pages/Analytics'));
const Inquiries = lazy(() => import('@/admin/pages/Inquiries'));
const Quotes = lazy(() => import('@/admin/pages/Quotes'));
const PriceFormula = lazy(() => import('@/admin/pages/PriceFormula'));
const SalesConfigurator = lazy(() => import('@/admin/pages/SalesConfigurator'));
const QuotePrint = lazy(() => import('@/admin/pages/QuotePrint'));
const Appointments = lazy(() => import('@/admin/pages/Appointments'));
const AppointmentServices = lazy(() => import('@/admin/pages/AppointmentServices'));
// Sales channels, settings
const OnlineStore = lazy(() => import('@/admin/pages/OnlineStore'));
const ContentEditor = lazy(() => import('@/admin/pages/ContentEditor'));
const Slides = lazy(() => import('@/admin/pages/Slides'));
const SlideEdit = lazy(() => import('@/admin/pages/SlideEdit'));
const Integrations = lazy(() => import('@/admin/pages/Integrations'));
const SettingsPage = lazy(() => import('@/admin/pages/SettingsPage'));
const ModuleMap = lazy(() => import('@/admin/pages/ModuleMap'));

function Loader() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-ink/15 border-t-brand-600" />
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const authed = useUi((s) => s.adminAuthed && (!SERVER_MODE || !!s.adminUser));
  if (!authed) return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}

const STORAGE_FULL = defineDict({
  de: { full: 'Der Speicher für Demodaten ist voll — löschen Sie einige hochgeladene Bilder oder setzen Sie die Demo zurück.' },
  sq: { full: 'Hapësira për të dhënat e demos është plot — fshini disa imazhe të ngarkuara ose rivendosni demon.' },
  en: { full: 'Demo data storage is full — delete some uploaded images or reset the demo.' },
});

/** Screen-reader labels of the toast area, in the language of the current area (storefront / CMS). */
const TOASTER = defineDict({
  de: { region: 'Benachrichtigungen', close: 'Benachrichtigung schließen' },
  sq: { region: 'Njoftimet', close: 'Mbyll njoftimin' },
  en: { region: 'Notifications', close: 'Close notification' },
});

/** Old v1 CMS URLs → v2 screens, keeping ?query (e.g. /admin/upiti?id=inq_120 → /admin/kontakti?id=inq_120). */
function Redirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

function Root() {
  const brand = useDb((s) => s.settings.brandColor);
  const { pathname } = useLocation();
  const admin = pathname === '/admin' || pathname.startsWith('/admin/');
  const toasterLang = useUi((s) => (admin ? s.adminLang : s.lang));
  // Neutral CMS theme under /admin (PDF p.07); the storefront (and the builder's preview iframe) keeps the TERSUN red.
  useLayoutEffect(() => setAdminTheme(admin), [admin]);
  useEffect(() => applyBrand(brand), [brand]);
  useEffect(() => startCrossTabSync(), []);
  useEffect(() => {
    const fn = () => {
      const ui = useUi.getState();
      const lang = document.documentElement.hasAttribute('data-admin') ? ui.adminLang : ui.lang;
      toast.error(STORAGE_FULL[lang].full);
    };
    window.addEventListener('tersun:storage-full', fn);
    return () => window.removeEventListener('tersun:storage-full', fn);
  }, []);
  return (
    <>
      <ScrollRestoration />
      <Suspense fallback={<Loader />}>
        <Outlet />
      </Suspense>
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        containerAriaLabel={TOASTER[toasterLang].region}
        toastOptions={{ className: 'font-sans', closeButtonAriaLabel: TOASTER[toasterLang].close }}
      />
    </>
  );
}

/** CMS screen guarded by roles & permissions (PDF p.42): `module` + optional `action` (default view). */
const screen = (path: string, module: Module | null, element: ReactNode, action?: Action): RouteObject => ({
  path,
  element: module ? (
    <RequirePerm module={module} action={action}>
      {element}
    </RequirePerm>
  ) : (
    element
  ),
});

// Route map — keep in sync with src/admin/layout/nav.ts (sidebar) and AGENT_BRIEF.md ("CMS v2 route map").
const adminRoutes: RouteObject[] = [
  { index: true, element: <RequirePerm module="overview"><Dashboard /></RequirePerm> },
  // Porositë
  screen('narudzbe', 'orders', <Orders />),
  screen('narudzbe/:id', 'orders', <OrderDetail />),
  screen('nacrti', 'drafts', <DraftOrders />),
  screen('nacrti/:id', 'drafts', <DraftOrderEdit />), // 'novi' = new draft
  screen('povrati', 'returns', <Returns />),
  // Produktet
  screen('proizvodi', 'products', <Products />),
  screen('proizvodi/novi', 'products', <ProductEdit />),
  screen('proizvodi/:id', 'products', <ProductEdit />),
  screen('kolekcije', 'collections', <Collections />),
  screen('kolekcije/:id', 'collections', <CollectionEdit />),
  screen('kategorije', 'products', <Categories />),
  screen('inventar', 'inventory', <Inventory />),
  screen('nabavke', 'purchasing', <PurchaseOrders />),
  // Klientët
  screen('kupci', 'customers', <Customers />),
  screen('segmenti', 'segments', <Segments />),
  // Rritja · Zbritjet
  screen('ponude', 'offers', <Offers />),
  screen('ponude/:id', 'offers', <OfferEdit />),
  screen('popusti', 'discounts', <Discounts />),
  screen('popusti/:id', 'discounts', <DiscountEdit />),
  // Përmbajtja
  screen('stranice', 'content', <Pages />),
  screen('stranice/:id', 'content', <PageEdit />),
  screen('savjeti', 'content', <Posts />),
  screen('savjeti/:id', 'content', <PostEdit />),
  screen('projekti', 'content', <ProjectsAdmin />),
  screen('meniji', 'content', <Menus />),
  screen('modeli', 'content', <ContentModels />),
  screen('mediji', 'content', <Media />),
  // Tregjet · Analitika
  screen('trzista', 'markets', <Markets />),
  screen('analitika', 'analytics', <Analytics />),
  // Kontaktet · Terminet
  screen('kontakti', 'contacts', <Inquiries />),
  screen('kontakti/ponude', 'quotes', <Quotes />),
  screen('shitje/formula', 'quotes', <PriceFormula />, 'publish'),
  screen('termini', 'appointments', <Appointments />),
  screen('termini/usluge', 'appointments', <AppointmentServices />),
  // Kanale shitjeje
  screen('prodavnica', 'onlineStore', <OnlineStore />),
  screen('prodavnica/editor', 'onlineStore', <ContentEditor />),
  screen('prodavnica/slajdovi', 'onlineStore', <Slides />),
  screen('prodavnica/slajdovi/:id', 'onlineStore', <SlideEdit />),
  screen('integracije', 'integrations', <Integrations />),
  // Konfigurimet · Harta e moduleve
  screen('konfiguracija', 'settings', <SettingsPage />),
  screen('konfiguracija/:section', 'settings', <SettingsPage />),
  screen('moduli', null, <ModuleMap />),
  // v1 URLs
  { path: 'upiti', element: <Redirect to="/admin/kontakti" /> },
  { path: 'sadrzaj', element: <Redirect to="/admin/prodavnica/editor" /> },
  { path: 'kuponi', element: <Redirect to="/admin/popusti" /> },
  { path: 'postavke', element: <Redirect to="/admin/konfiguracija" /> },
  { path: '*', element: <Navigate to="/admin" replace /> },
];

const router = createBrowserRouter([
  {
    element: <Root />,
    // a screen that fails to render shows a way back instead of a blank page
    errorElement: <RouteError />,
    children: [
      {
        element: <SiteLayout />,
        children: [
          { index: true, element: <Home /> },
          { path: 'shop', element: <Shop /> },
          { path: 'shop/:category', element: <Shop /> },
          { path: 'product/:slug', element: <ProductPage /> },
          { path: 'collection/:slug', element: <CollectionPage /> },
          { path: 'offer/:slug', element: <OfferPage /> },
          { path: 'cart', element: <CartPage /> },
          { path: 'checkout', element: <Checkout /> },
          { path: 'order/:id', element: <OrderSuccess /> },
          { path: 'services', element: <Services /> },
          { path: 'projects', element: <Projects /> },
          { path: 'about', element: <About /> },
          { path: 'contact', element: <Contact /> },
          { path: 'journal', element: <Blog /> },
          { path: 'journal/:slug', element: <PostPage /> },
          { path: 'page/:slug', element: <CmsPageView /> },
          { path: 'search', element: <SearchPage /> },
          { path: 'wishlist', element: <Wishlist /> },
          { path: '3d', element: <Suspense fallback={<Loader />}><Builder3DPage /></Suspense> },
          { path: '*', element: <NotFound /> },
        ],
      },
      { path: 'admin/login', element: <Login /> },
      {
        // Printable invoice — outside the CMS shell
        path: 'admin/faktura/:id',
        element: (
          <RequireAuth>
            <Invoice />
          </RequireAuth>
        ),
      },
      {
        // Printable offer — outside the CMS shell
        path: 'admin/oferta/:id',
        element: (
          <RequireAuth>
            <RequirePerm module="quotes">
              <QuotePrint />
            </RequirePerm>
          </RequireAuth>
        ),
      },
      {
        // The 3D builder for the sales team (full screen): configurations go into an offer
        path: 'admin/shitje/konfigurator',
        element: (
          <RequireAuth>
            <RequirePerm module="quotes" action="edit">
              <SalesConfigurator />
            </RequirePerm>
          </RequireAuth>
        ),
      },
      {
        path: 'admin',
        element: (
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        ),
        children: adminRoutes,
      },
    ],
  },
], { basename: BASENAME });

export default function App() {
  return <RouterProvider router={router} />;
}
