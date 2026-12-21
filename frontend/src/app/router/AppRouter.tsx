import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import { AccountOverviewPage } from '../../features/auth/pages/AccountOverviewPage';
import { ForgotPasswordPage } from '../../features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '../../features/auth/pages/LoginPage';
import { RegisterPage } from '../../features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '../../features/auth/pages/ResetPasswordPage';
import { VerifyEmailPage } from '../../features/auth/pages/VerifyEmailPage';
import { VerifyPhonePage } from '../../features/auth/pages/VerifyPhonePage';
import { ConnectDashboardPage } from '../../features/connect/pages/ConnectDashboardPage';
import { HomePage } from '../../features/storefront/pages/HomePage';
import { StorefrontNoticePage } from '../../features/storefront/pages/StorefrontNoticePage';
import type { StoreProduct } from '../../types/storefront';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRouter() {
  const [cartCount, setCartCount] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  };

  const handleAddToCart = (_product: StoreProduct) => {
    setCartCount((prev) => prev + 1);
  };

  return (
    <BrowserRouter>
      <StorefrontLayout cartCount={cartCount}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
              />
            }
          />
          <Route path="/connect" element={<ConnectDashboardPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route
            path="/verify-phone"
            element={
              <ProtectedRoute>
                <VerifyPhonePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountOverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shop"
            element={
              <StorefrontNoticePage
                title="Product Catalogue"
                description="The full searchable product catalogue and category filters will be connected to the NestJS backend in the Catalogue & Shopping phase."
              />
            }
          />
          <Route
            path="/products/:slug"
            element={
              <StorefrontNoticePage
                title="Product Details"
                description="Detailed product view, variant selection, and verified reviews will be connected in the Catalogue phase."
              />
            }
          />
          <Route
            path="/cart"
            element={
              <StorefrontNoticePage
                title="Shopping Cart"
                description="Cart management and discreet checkout will be implemented in the Shopping & Checkout phase."
              />
            }
          />
          <Route
            path="/about"
            element={
              <StorefrontNoticePage
                title="About TRENDY"
                description="TRENDY is a private, discreet, and trusted adult-wellness shopping destination in Rwanda."
              />
            }
          />
          <Route
            path="/contact"
            element={
              <StorefrontNoticePage
                title="Contact Us"
                description="Reach our support team confidentially at support@trendy.rw or +250 788 123 456."
              />
            }
          />
          <Route
            path="/faq"
            element={
              <StorefrontNoticePage
                title="Frequently Asked Questions"
                description="Answers about discreet packaging, delivery across Rwanda, and account privacy."
              />
            }
          />
          <Route
            path="/shipping"
            element={
              <StorefrontNoticePage
                title="Shipping Policy"
                description="All orders ship in plain, unmarked packaging with confidential delivery handling."
              />
            }
          />
          <Route
            path="/returns"
            element={
              <StorefrontNoticePage
                title="Returns & Refunds"
                description="Unopened, sealed items are eligible for review and return in accordance with hygiene standards."
              />
            }
          />
          <Route
            path="/privacy"
            element={
              <StorefrontNoticePage
                title="Privacy Policy"
                description="Your personal details, browsing history, and billing records are protected and never shared."
              />
            }
          />
          <Route
            path="/terms"
            element={
              <StorefrontNoticePage
                title="Terms & Conditions"
                description="By using TRENDY, you confirm that you are 18 years of age or older."
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </StorefrontLayout>
    </BrowserRouter>
  );
}
