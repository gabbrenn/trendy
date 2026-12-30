import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import { useCart } from '../providers/CartProvider';
import { AccountLayout } from '../../features/account/components/AccountLayout';
import { AccountAddressesPage } from '../../features/account/pages/AccountAddressesPage';
import { AccountDashboardPage } from '../../features/account/pages/AccountDashboardPage';
import { AccountMessagesPage } from '../../features/account/pages/AccountMessagesPage';
import { AccountOrdersPage } from '../../features/account/pages/AccountOrdersPage';
import { AccountProfilePage } from '../../features/account/pages/AccountProfilePage';
import { AccountSecurityPage } from '../../features/account/pages/AccountSecurityPage';
import { AccountWishlistPage } from '../../features/account/pages/AccountWishlistPage';
import { AdminLayout } from '../../features/admin/components/AdminLayout';
import { AdminCategoriesPage } from '../../features/admin/pages/AdminCategoriesPage';
import { AdminCustomersPage } from '../../features/admin/pages/AdminCustomersPage';
import { AdminDashboardPage } from '../../features/admin/pages/AdminDashboardPage';
import { AdminMessagesPage } from '../../features/admin/pages/AdminMessagesPage';
import { AdminProductsPage } from '../../features/admin/pages/AdminProductsPage';
import { AdminSellerApplicationsPage } from '../../features/admin/pages/AdminSellerApplicationsPage';
import { AdminSellersPage } from '../../features/admin/pages/AdminSellersPage';
import { ForgotPasswordPage } from '../../features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '../../features/auth/pages/LoginPage';
import { RegisterPage } from '../../features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '../../features/auth/pages/ResetPasswordPage';
import { VerifyEmailPage } from '../../features/auth/pages/VerifyEmailPage';
import { VerifyPhonePage } from '../../features/auth/pages/VerifyPhonePage';
import { ConnectDashboardPage } from '../../features/connect/pages/ConnectDashboardPage';
import { SellerLayout } from '../../features/seller/components/SellerLayout';
import { SellerDashboardPage } from '../../features/seller/pages/SellerDashboardPage';
import { SellerMessagesPage } from '../../features/seller/pages/SellerMessagesPage';
import { SellerOnboardingPage } from '../../features/seller/pages/SellerOnboardingPage';
import { SellerProductsPage } from '../../features/seller/pages/SellerProductsPage';
import { SellerProfilePage } from '../../features/seller/pages/SellerProfilePage';
import { CartPage } from '../../features/storefront/pages/CartPage';
import { CheckoutPage } from '../../features/storefront/pages/CheckoutPage';
import { GuestMessagesPage } from '../../features/storefront/pages/GuestMessagesPage';
import { HomePage } from '../../features/storefront/pages/HomePage';
import { OrderConfirmationPage } from '../../features/storefront/pages/OrderConfirmationPage';
import { ProductDetailPage } from '../../features/storefront/pages/ProductDetailPage';
import { ShopPage } from '../../features/storefront/pages/ShopPage';
import { StorefrontNoticePage } from '../../features/storefront/pages/StorefrontNoticePage';
import { StoreProfilePage } from '../../features/storefront/pages/StoreProfilePage';
import { useAuth } from '../../hooks/useAuth';
import { accountApi } from '../../services/accountApi';
import type { PublicProduct } from '../../types/catalogue';
import { ProtectedRoute } from './ProtectedRoute';

function AppRoutesInner() {
  const { isAuthenticated, accessToken } = useAuth();
  const { cartCount, addToCart } = useCart();
  const navigate = useNavigate();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setWishlistIds([]);
      return;
    }
    let active = true;
    accountApi
      .getWishlist(accessToken)
      .then((res) => {
        if (active) {
          setWishlistIds(res.items.map((item) => item.productId));
        }
      })
      .catch(() => {
        // Ignore silent wishlist sync failure on initial load
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, accessToken]);

  const handleToggleWishlist = useCallback(
    async (productId: string, liveProduct?: PublicProduct) => {
      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) =>
        exists ? prev.filter((id) => id !== productId) : [...prev, productId],
      );

      if (!isAuthenticated || !accessToken) {
        return;
      }

      try {
        if (exists) {
          await accountApi.removeFromWishlist(accessToken, productId);
        } else {
          await accountApi.addToWishlist(accessToken, {
            productId,
            productSlug: liveProduct?.slug,
            productName: liveProduct?.name ?? 'Saved Product',
            productImageUrl: liveProduct?.primaryImageUrl ?? undefined,
            categoryName: liveProduct?.category.name,
            priceRwf: liveProduct?.basePriceRwf,
          });
        }
      } catch {
        setWishlistIds((prev) =>
          exists ? [...prev, productId] : prev.filter((id) => id !== productId),
        );
      }
    },
    [wishlistIds, isAuthenticated, accessToken],
  );

  const handleAddToCart = useCallback(
    async (product: PublicProduct, variantId?: string | null) => {
      if (product.hasVariants && !variantId) {
        const firstAvailable = product.variants.find((v) => v.isAvailable);
        if (!firstAvailable) {
          navigate(`/products/${encodeURIComponent(product.slug)}`);
          return;
        }
        await addToCart(product.id, firstAvailable.id, 1);
        return;
      }
      await addToCart(product.id, variantId ?? null, 1);
    },
    [addToCart, navigate],
  );

  return (
    <Routes>
        {/* Dedicated Platform Admin Application Shell (no storefront header/footer) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['PLATFORM_ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="messages" element={<AdminMessagesPage />} />
          <Route path="sellers" element={<AdminSellersPage />} />
          <Route path="seller-applications" element={<AdminSellerApplicationsPage />} />
        </Route>

        {/* Dedicated Independent Seller Application Shell */}
        <Route
          path="/seller"
          element={
            <ProtectedRoute allowedRoles={['INDEPENDENT_SELLER']}>
              <SellerLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<SellerDashboardPage />} />
          <Route path="products" element={<SellerProductsPage />} />
          <Route path="messages" element={<SellerMessagesPage />} />
          <Route path="profile" element={<SellerProfilePage />} />
        </Route>

        {/* Dedicated Customer Account Shell */}
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AccountDashboardPage />} />
          <Route path="profile" element={<AccountProfilePage />} />
          <Route path="addresses" element={<AccountAddressesPage />} />
          <Route path="wishlist" element={<AccountWishlistPage />} />
          <Route path="messages" element={<AccountMessagesPage />} />
          <Route path="orders" element={<AccountOrdersPage />} />
          <Route path="orders/:orderId" element={<AccountOrdersPage />} />
          <Route path="security" element={<AccountSecurityPage />} />
        </Route>

        {/* Public Storefront */}
        <Route
          element={
            <StorefrontLayout cartCount={cartCount}>
              <Outlet />
            </StorefrontLayout>
          }
        >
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
            path="/sell"
            element={
              <ProtectedRoute>
                <SellerOnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shop"
            element={
              <ShopPage
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
              />
            }
          />
          <Route
            path="/products/:slug"
            element={
              <ProductDetailPage
                wishlistIds={wishlistIds}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
              />
            }
          />
          <Route path="/stores/:slug" element={<StoreProfilePage />} />
          <Route path="/messages/guest" element={<GuestMessagesPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/checkout/confirmation" element={<OrderConfirmationPage />} />
          <Route
            path="/orders/:orderId/confirmation"
            element={<OrderConfirmationPage />}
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
        </Route>
      </Routes>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutesInner />
    </BrowserRouter>
  );
}
