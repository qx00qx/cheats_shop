import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import IceIntro from "./components/IceIntro";

import { useAuth } from "./store/auth";
import { Modal } from "./components";
import YandexMetrikaTracker from "./components/YandexMetrikaTracker";
import PromotionModal from "./components/PromotionModal";
import DomainNoticeModal from "./components/DomainNoticeModal";
import ScrollToTop from "./components/ScrollToTop";
import AccountReturnLocationTracker from "./components/AccountReturnLocationTracker";
import RecentPurchaseToast from "./components/RecentPurchaseToast";

const HomePage = lazy(() => import("./pages/HomePage"));
const CatalogPage = lazy(() => import("./pages/CatalogPage"));
const AccountsPage = lazy(() => import("./pages/AccountsPage"));
const StatusPage = lazy(() => import("./pages/StatusPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const ReferralPage = lazy(() => import("./pages/ReferralPage"));
const ReferralProgramPage = lazy(() => import("./pages/ReferralProgramPage"));
const PartnershipPage = lazy(() => import("./pages/PartnershipPage"));
const LoyaltyPage = lazy(() => import("./pages/LoyaltyPage"));
const BonusesPage = lazy(() => import("./pages/BonusesPage"));
const BalancePage = lazy(() => import("./pages/BalancePage"));
const OrderHistoryPage = lazy(() => import("./pages/OrderHistoryPage"));
const PaymentSuccessPage = lazy(() => import("./pages/PaymentSuccessPage"));
const PaymentFailPage = lazy(() => import("./pages/PaymentFailPage"));
const TwoFactorPage = lazy(() => import("./pages/TwoFactorPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const CookiePage = lazy(() => import("./pages/CookiePage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const BlogArticlePage = lazy(() => import("./pages/BlogArticlePage"));
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const GamePage = lazy(() => import("./pages/GamePage"));
const ItemPage = lazy(() => import("./pages/ItemPage"));
const PurchaseDeliveryPage = lazy(() => import("./pages/PurchaseDeliveryPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const UserAgreement = lazy(() => import("./pages/UserAgreement"));
const RanksPage = lazy(() => import("./pages/RanksPage"));

function LazyPage({ component: Page }: { component: ComponentType }) {
  return (
    <Suspense fallback={<div className="container" role="status">Загрузка страницы…</div>}>
      <Page />
    </Suspense>
  );
}

function LegacyBlogArticleRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/blog/${encodeURIComponent(slug ?? "")}`} replace />;
}

export default function App() {
  const { loadMe } = useAuth();
  useEffect(() => {
    loadMe();
  }, [loadMe]);

  return (
    <>
      <IceIntro />
      <YandexMetrikaTracker />
      <ScrollToTop />
      <AccountReturnLocationTracker />
      <Modal />
      <PromotionModal />
      <DomainNoticeModal />
      <RecentPurchaseToast />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<LazyPage component={HomePage} />} />
          <Route path="/catalog" element={<LazyPage component={CatalogPage} />} />
          {/* <Route path="/catalog/:slug" element={<ProductPage />} /> */}
          <Route path="/accounts" element={<LazyPage component={AccountsPage} />} />
          <Route path="/status" element={<LazyPage component={StatusPage} />} />
          <Route path="/cart" element={<LazyPage component={CartPage} />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <LazyPage component={CheckoutPage} />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<LazyPage component={LoginPage} />} />
          <Route path="/register" element={<LazyPage component={RegisterPage} />} />
          <Route path="/forgot-password" element={<LazyPage component={ForgotPasswordPage} />} />
          <Route path="/reset-password" element={<LazyPage component={ResetPasswordPage} />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <LazyPage component={ProfilePage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/balance"
            element={
              <ProtectedRoute>
                <LazyPage component={BalancePage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <LazyPage component={OrderHistoryPage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/history"
            element={
              <ProtectedRoute>
                <LazyPage component={OrderHistoryPage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/bonuses"
            element={
              <ProtectedRoute>
                <LazyPage component={BonusesPage} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/referrals"
            element={
              <ProtectedRoute>
                <LazyPage component={ReferralPage} />
              </ProtectedRoute>
            }
          />
          <Route path="/referrals" element={<LazyPage component={ReferralProgramPage} />} />
          <Route path="/partnership" element={<LazyPage component={PartnershipPage} />} />
          <Route path="/loyalty" element={<LazyPage component={LoyaltyPage} />} />
          <Route path="/ranks" element={<LazyPage component={RanksPage} />} />
          <Route
            path="/2fa"
            element={
              <ProtectedRoute>
                <LazyPage component={TwoFactorPage} />
              </ProtectedRoute>
            }
          />
          <Route path="/payment/success" element={<LazyPage component={PaymentSuccessPage} />} />
          <Route path="/payment/fail" element={<LazyPage component={PaymentFailPage} />} />
          <Route path="/blog" element={<LazyPage component={BlogPage} />} />
          <Route path="/blogs" element={<Navigate to="/blog" replace />} />
          <Route path="/blog/:slug" element={<LazyPage component={BlogArticlePage} />} />
          <Route path="/blogs/:slug" element={<LegacyBlogArticleRedirect />} />
          <Route path="/cookie" element={<LazyPage component={CookiePage} />} />
          <Route path="/catalog/:slug" element={<LazyPage component={GamePage} />} />
          <Route path="/item/:alias" element={<LazyPage component={ItemPage} />} />
          <Route path="/purchase/delivery" element={<LazyPage component={PurchaseDeliveryPage} />} />

          <Route
            path="/asdnrwe/*"
            element={
              <ProtectedRoute adminOnly>
                <LazyPage component={AdminLayout} />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<LazyPage component={NotFoundPage} />} />
          <Route path="/privacy" element={<LazyPage component={PrivacyPage} />} />
          <Route path="/user-agreement" element={<LazyPage component={UserAgreement} />} />
        </Route>
      </Routes>
    </>
  );
}