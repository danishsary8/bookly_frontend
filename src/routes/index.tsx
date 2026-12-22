import { Suspense, lazy, useEffect } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { EnglishOnly } from "../i18n";
import Loading from "../components/ui/loading";
import ClientLayout from "../layouts/ClientLayout";
import LegacyAdminRedirect from "./LegacyAdminRedirect";
import LegacyBrowseRedirect from "./LegacyBrowseRedirect";
import LegacyOrderRedirect from "./LegacyOrderRedirect";
import { GuestOnly, RequireCustomer, RequireVerified } from "./guards";
import { RequirePortal, RequireStaffSetup, StaffGuestOnly } from "./adminGuards";

const Home = lazy(() => import("../pages/HomePage"));
const CartPage = lazy(() => import("../pages/cart/CartPage"));
const LoginPage = lazy(() => import("../pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("../pages/auth/RegisterPage"));
const FacebookSignUpPage = lazy(() => import("../pages/auth/FacebookSignUpPage"));
const VerifyEmailPage = lazy(() => import("../pages/auth/VerifyEmailPage"));
const ForgotPasswordPage = lazy(() => import("../pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("../pages/auth/ResetPasswordPage"));
const loadBookDetail = () => import("../pages/catalog/BookDetailPage");
const BookDetail = lazy(loadBookDetail);
const PhotoSearchPage = lazy(() => import("../pages/catalog/PhotoSearchPage"));
const CheckoutPage = lazy(() => import("../pages/checkout/CheckoutPage"));
const OrderConfirmationPage = lazy(() => import("../pages/checkout/OrderConfirmationPage"));
const AccountLayout = lazy(() => import("../features/account/AccountLayout").then((m) => ({ default: m.AccountLayout })));
const AccountOverviewPage = lazy(() => import("../pages/account/AccountOverviewPage"));
const ProfilePage = lazy(() => import("../pages/account/ProfilePage"));
const SecurityPage = lazy(() => import("../pages/account/SecurityPage"));
const AddressesPage = lazy(() => import("../pages/account/AddressesPage"));
const WishlistPage = lazy(() => import("../pages/account/WishlistPage"));
const SupportPage = lazy(() => import("../pages/account/SupportPage"));
const SupportInboxPage = lazy(() => import("../pages/admin/SupportInboxPage"));
const AssistantPage = lazy(() => import("../pages/admin/AssistantPage"));
const AssistantKnowledgePage = lazy(() => import("../pages/admin/AssistantKnowledgePage"));
const ReadingListsPage = lazy(() => import("../pages/account/ReadingListsPage"));
const ReferralsPage = lazy(() => import("../pages/account/ReferralsPage"));
const CouponsPage = lazy(() => import("../pages/account/CouponsPage"));
const ReferralsAdminPage = lazy(() => import("../pages/admin/ReferralsPage"));
const ReadingListPage = lazy(() => import("../pages/catalog/ReadingListPage"));
const ReadingListPicksPage = lazy(() => import("../pages/admin/ReadingListPicksPage"));
const OrdersPage = lazy(() => import("../pages/account/OrdersPage"));
const MyEbooksPage = lazy(() => import("../pages/account/MyEbooksPage"));
const ReaderPage = lazy(() => import("../pages/reader/ReaderPage"));
const OrderDetailPage = lazy(() => import("../pages/account/OrderDetailPage"));
const KhqrPayPage = lazy(() => import("../pages/account/KhqrPayPage"));
const ReturnRequestPage = lazy(() => import("../pages/account/ReturnRequestPage"));
const InvoicePrintPage = lazy(() => import("../pages/account/InvoicePrintPage"));
const ReturnsPage = lazy(() => import("../pages/account/ReturnsPage"));
const ReturnDetailPage = lazy(() => import("../pages/account/ReturnDetailPage"));
const ReviewsPage = lazy(() => import("../pages/account/ReviewsPage"));
const StaffLoginPage = lazy(() => import("../pages/admin/auth/StaffLoginPage"));
const StaffTwoFactorSetupPage = lazy(() => import("../pages/admin/auth/StaffTwoFactorSetupPage"));
const StaffResetPasswordPage = lazy(() => import("../pages/admin/auth/StaffResetPasswordPage"));
const AdminShell = lazy(() => import("../features/admin/AdminShell").then((m) => ({ default: m.AdminShell })));
const DashboardPage = lazy(() => import("../pages/admin/DashboardPage"));
const ReportsPage = lazy(() => import("../pages/admin/ReportsPage"));
const PurchaseListPage = lazy(() => import("../pages/admin/PurchaseListPage"));
const SuppliersPage = lazy(() => import("../pages/admin/SuppliersPage"));
const SearchInsightsPage = lazy(() => import("../pages/admin/SearchInsightsPage"));
const SettingsPage = lazy(() => import("../pages/admin/SettingsPage"));
const DashboardPrintPage = lazy(() => import("../pages/admin/DashboardPrintPage"));
const AdminBooksPage = lazy(() => import("../pages/admin/BooksPage"));
const StockAdminPage = lazy(() => import("../pages/admin/StockAdminPage"));
const BookEditPage = lazy(() => import("../pages/admin/BookEditPage"));
const LookupPage = lazy(() => import("../pages/admin/LookupPage"));
const OrdersAdminPage = lazy(() => import("../pages/admin/OrdersAdminPage"));
const OrderAdminPage = lazy(() => import("../pages/admin/OrderAdminPage"));
const OrderDocumentsPrintPage = lazy(() => import("../pages/admin/OrderDocumentsPrintPage"));
const DailySalesPrintPage = lazy(() => import("../pages/admin/DailySalesPrintPage"));
const ReturnsAdminPage = lazy(() => import("../pages/admin/ReturnsAdminPage"));
const ReturnAdminPage = lazy(() => import("../pages/admin/ReturnAdminPage"));
const ReviewsAdminPage = lazy(() => import("../pages/admin/ReviewsAdminPage"));
const CouponsAdminPage = lazy(() => import("../pages/admin/CouponsAdminPage"));
const OffersAdminPage = lazy(() => import("../pages/admin/OffersAdminPage"));
const OfferEditPage = lazy(() => import("../pages/admin/OfferEditPage"));
const RewardsAdminPage = lazy(() => import("../pages/admin/RewardsAdminPage"));
const PromotionsAdminPage = lazy(() => import("../pages/admin/PromotionsAdminPage"));
const GiftsPage = lazy(() => import("../pages/admin/GiftsPage"));
const RatingsPage = lazy(() => import("../pages/admin/RatingsPage"));
const CollectionsAdminPage = lazy(() => import("../pages/admin/CollectionsAdminPage"));
const CollectionEditPage = lazy(() => import("../pages/admin/CollectionEditPage"));
const CustomersAdminPage = lazy(() => import("../pages/admin/CustomersAdminPage"));
const CustomerAdminPage = lazy(() => import("../pages/admin/CustomerAdminPage"));
const MembersAdminPage = lazy(() => import("../pages/admin/MembersAdminPage"));
const ExchangeRatesPage = lazy(() => import("../pages/admin/ExchangeRatesPage"));
const AuditLogPage = lazy(() => import("../pages/admin/AuditLogPage"));
const NewsletterAdminPage = lazy(() => import("../pages/admin/NewsletterAdminPage"));
const TrashAdminPage = lazy(() => import("../pages/admin/TrashAdminPage"));
const StaffSecurityPage = lazy(() => import("../pages/admin/StaffSecurityPage"));
const NewsletterConfirmPage = lazy(() => import("../pages/NewsletterConfirmPage"));
const NewsletterUnsubscribePage = lazy(() => import("../pages/NewsletterUnsubscribePage"));
const CartReminderStopPage = lazy(() => import("../pages/CartReminderStopPage"));
const ShippingPage = lazy(() => import("../pages/content/ShippingPage"));
const ReturnsPolicyPage = lazy(() => import("../pages/content/ReturnsPolicyPage"));
const FaqPage = lazy(() => import("../pages/content/FaqPage"));
const AboutPage = lazy(() => import("../pages/content/AboutPage"));
const ContactPage = lazy(() => import("../pages/content/ContactPage"));
const PrivacyPage = lazy(() => import("../pages/content/PrivacyPage"));
const TermsPage = lazy(() => import("../pages/content/TermsPage"));
const NotFound = lazy(() => import("../pages/content/NotFoundPage"));
const BooksPage = lazy(() => import("../pages/catalog/BooksPage"));
const SearchPage = lazy(() => import("../pages/catalog/SearchPage"));
const AuthorsPage = lazy(() => import("../pages/catalog/AuthorsPage"));
const AuthorPage = lazy(() => import("../pages/catalog/AuthorPage"));
const SeriesListPage = lazy(() => import("../pages/catalog/SeriesListPage"));
const SeriesPage = lazy(() => import("../pages/catalog/SeriesPage"));
const CollectionPage = lazy(() => import("../pages/catalog/CollectionPage"));
const OfferPage = lazy(() => import("../pages/catalog/OfferPage"));
const CategoryPage = lazy(() => import("../pages/catalog/CategoryPage"));
const PublisherPage = lazy(() => import("../pages/catalog/PublisherPage"));
// Development-only reference page for the UI kit; not part of production builds.
const UiKit = import.meta.env.DEV ? lazy(() => import("../pages/dev/UiKit")) : null;
const SentryTestPage = import.meta.env.DEV ? lazy(() => import("../pages/dev/SentryTestPage")) : null;

// The staff area and printed documents stay in English whatever language the shop is shown in.
const EnglishArea = () => (
  <EnglishOnly>
    <Outlet />
  </EnglishOnly>
);

const sharedWorkspaceRoutes = (
  <>
    <Route index element={<DashboardPage />} />
    <Route path="books" element={<AdminBooksPage />} />
    <Route path="stock" element={<StockAdminPage />} />
    <Route path="suppliers" element={<SuppliersPage />} />
    <Route path="search-insights" element={<SearchInsightsPage />} />
    <Route path="books/new" element={<BookEditPage />} />
    <Route path="books/:id" element={<BookEditPage key="edit" />} />
    <Route path="authors" element={<LookupPage key="authors" kind="authors" />} />
    <Route path="categories" element={<LookupPage key="categories" kind="categories" />} />
    <Route path="publishers" element={<LookupPage key="publishers" kind="publishers" />} />
    <Route path="series" element={<LookupPage key="series" kind="series" />} />
    <Route path="orders" element={<OrdersAdminPage />} />
    <Route path="orders/:id" element={<OrderAdminPage />} />
    <Route path="returns" element={<ReturnsAdminPage />} />
    <Route path="returns/:id" element={<ReturnAdminPage />} />
    <Route path="reviews" element={<ReviewsAdminPage />} />
    <Route path="support" element={<SupportInboxPage />} />
    <Route path="assistant" element={<AssistantPage />} />
    <Route path="assistant/knowledge" element={<AssistantKnowledgePage />} />
    <Route path="coupons" element={<CouponsAdminPage />} />
    <Route path="offers" element={<OffersAdminPage />} />
    <Route path="promotions" element={<PromotionsAdminPage />} />
    <Route path="rewards" element={<RewardsAdminPage />} />
    <Route path="gifts" element={<GiftsPage />} />
    <Route path="ratings" element={<RatingsPage />} />
    <Route path="reading-lists" element={<ReadingListPicksPage />} />
    <Route path="collections" element={<CollectionsAdminPage />} />
    <Route path="customers" element={<CustomersAdminPage />} />
    <Route path="customers/:id" element={<CustomerAdminPage />} />
    <Route path="security" element={<StaffSecurityPage />} />
  </>
);

const AppRoutes = () => {
  // Prefetch the book page while idle so the cover morph never waits on a lazy chunk.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    idle(() => void loadBookDetail());
  }, []);

  return (
    <Suspense fallback={<div className="section-wrap py-10"><Loading /></div>}>
      <Routes>
        {/* Redirects sit outside the layout so the page transition never re-runs them. */}
        <Route path="/browse" element={<LegacyBrowseRedirect />} />
        <Route path="/profile" element={<Navigate to="/account/profile" replace />} />
        <Route path="/favorites" element={<Navigate to="/account/wishlist" replace />} />
        <Route path="/orders" element={<Navigate to="/account/orders" replace />} />
        <Route path="/orders/:id" element={<LegacyOrderRedirect />} />
        <Route path="/invoices" element={<Navigate to="/account/orders" replace />} />
        <Route element={<RequireVerified />}>
          <Route path="/read/:bookId" element={<ReaderPage />} />
        </Route>
        <Route path="/read/:bookId/preview" element={<ReaderPage />} />
        <Route element={<ClientLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/books" element={<BooksPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/search/photo" element={<PhotoSearchPage />} />
          <Route path="/authors" element={<AuthorsPage />} />
          <Route path="/authors/:id" element={<AuthorPage />} />
          <Route path="/series" element={<SeriesListPage />} />
          <Route path="/series/:id" element={<SeriesPage />} />
          <Route path="/collections/:slug" element={<CollectionPage />} />
          <Route path="/offers/:id" element={<OfferPage />} />
          <Route path="/lists/:slug" element={<ReadingListPage />} />
          <Route path="/categories/:slug" element={<CategoryPage />} />
          <Route path="/publishers/:id" element={<PublisherPage />} />
          <Route path="/books/:id" element={<BookDetail />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/shipping" element={<ShippingPage />} />
          <Route path="/returns-policy" element={<ReturnsPolicyPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/newsletter/confirm" element={<NewsletterConfirmPage />} />
          <Route path="/newsletter/unsubscribe" element={<NewsletterUnsubscribePage />} />
          <Route path="/email/cart-reminders/stop" element={<CartReminderStopPage />} />
          {UiKit ? <Route path="/ui-kit" element={<UiKit />} /> : null}
          {SentryTestPage ? <Route path="/sentry-test" element={<SentryTestPage />} /> : null}
          <Route path="*" element={<NotFound />} />
          <Route element={<RequireVerified />}>
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/checkout/success/:id" element={<OrderConfirmationPage />} />
            <Route path="/account" element={<AccountLayout />}>
              <Route index element={<AccountOverviewPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="security" element={<SecurityPage />} />
              <Route path="addresses" element={<AddressesPage />} />
              <Route path="wishlist" element={<WishlistPage />} />
              <Route path="support" element={<SupportPage />} />
              <Route path="lists" element={<ReadingListsPage />} />
              <Route path="referrals" element={<ReferralsPage />} />
              <Route path="coupons" element={<CouponsPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="ebooks" element={<MyEbooksPage />} />
              <Route path="orders/:id" element={<OrderDetailPage />} />
              <Route path="orders/:id/return" element={<ReturnRequestPage />} />
              <Route path="orders/:id/pay" element={<KhqrPayPage />} />
              <Route path="returns" element={<ReturnsPage />} />
              <Route path="returns/:id" element={<ReturnDetailPage />} />
              <Route path="reviews" element={<ReviewsPage />} />
            </Route>
          </Route>
        </Route>

        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          {/* Phone sign-in moved to "Continue with Telegram" on the sign-in page. */}
          <Route path="/login/phone" element={<Navigate to="/login" replace />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/sign-up/facebook" element={<FacebookSignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
        <Route element={<RequireCustomer />}>
          <Route path="/verify-email" element={<VerifyEmailPage />} />
        </Route>
        <Route element={<EnglishArea />}>
          <Route element={<RequireVerified />}>
            <Route path="/account/orders/:id/invoice" element={<InvoicePrintPage />} />
          </Route>
          {/* Admin portal (/admin/*) — administrators only. */}
          <Route element={<StaffGuestOnly portal="admin" />}>
            <Route path="/admin/login" element={<StaffLoginPage portal="admin" />} />
            <Route path="/admin/reset-password" element={<StaffResetPasswordPage portal="admin" />} />
          </Route>
          <Route element={<RequireStaffSetup portal="admin" />}>
            <Route path="/admin/two-factor" element={<StaffTwoFactorSetupPage portal="admin" />} />
          </Route>
          <Route element={<RequirePortal portal="admin" />}>
            {/* Printable sheets sit outside the workspace frame so only the paper prints. */}
            <Route path="/admin/print" element={<OrderDocumentsPrintPage />} />
            <Route path="/admin/print/daily-sales" element={<DailySalesPrintPage />} />
            <Route path="/admin/reports/print" element={<DashboardPrintPage />} />
            <Route path="/admin" element={<AdminShell />}>
              {sharedWorkspaceRoutes}
              <Route path="settings" element={<SettingsPage />} />
              <Route path="offers/new" element={<OfferEditPage />} />
              <Route path="offers/:id" element={<OfferEditPage />} />
              <Route path="collections/new" element={<CollectionEditPage />} />
              <Route path="collections/:id" element={<CollectionEditPage />} />
              <Route path="referrals" element={<ReferralsAdminPage />} />
              <Route path="newsletter" element={<NewsletterAdminPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="purchases" element={<PurchaseListPage />} />
              <Route path="members" element={<MembersAdminPage />} />
              <Route path="exchange-rates" element={<ExchangeRatesPage />} />
              <Route path="audit-log" element={<AuditLogPage />} />
              <Route path="trash" element={<TrashAdminPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Route>

          {/* Staff portal (/staff/*) — staff members only. */}
          <Route element={<StaffGuestOnly portal="staff" />}>
            <Route path="/staff/login" element={<StaffLoginPage portal="staff" />} />
            <Route path="/staff/reset-password" element={<StaffResetPasswordPage portal="staff" />} />
          </Route>
          <Route element={<RequireStaffSetup portal="staff" />}>
            <Route path="/staff/two-factor" element={<StaffTwoFactorSetupPage portal="staff" />} />
          </Route>
          <Route element={<RequirePortal portal="staff" />}>
            <Route path="/staff/print" element={<OrderDocumentsPrintPage />} />
            <Route path="/staff/print/daily-sales" element={<DailySalesPrintPage />} />
            <Route path="/staff" element={<AdminShell />}>
              {sharedWorkspaceRoutes}
              <Route path="*" element={<Navigate to="/staff" replace />} />
            </Route>
          </Route>
        </Route>
        {/* V1 sent password-reset codes to /verify-otp. */}
        <Route path="/verify-otp" element={<Navigate to="/reset-password" replace />} />

        {/* V1 admin lived at /superadmin. */}
        <Route path="/superadmin/*" element={<LegacyAdminRedirect />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
