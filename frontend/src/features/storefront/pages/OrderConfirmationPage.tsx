import { ArrowRight, Clock, MapPin, Package, ShoppingBag, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { shoppingApi } from '../../../services/shoppingApi';
import type { OrderSummary } from '../../../types/shopping';
import { formatRwf } from '../../../utils/format';

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const { isAuthenticated, accessToken } = useAuth();

  const stateOrder = (location.state as { order?: OrderSummary; isGuest?: boolean } | null)?.order;
  const [order, setOrder] = useState<OrderSummary | null>(stateOrder ?? null);
  const [loading, setLoading] = useState(!stateOrder && Boolean(orderId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stateOrder || !orderId || !isAuthenticated || !accessToken) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    shoppingApi
      .getMyOrder(accessToken, orderId)
      .then((res) => {
        if (active) setOrder(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Order could not be loaded.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId, stateOrder, isAuthenticated, accessToken]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="h-72 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <Package className="mx-auto h-12 w-12 text-[var(--text-muted)]" />
        <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          Order Details Unavailable
        </h1>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          {error ?? 'Return to the shop or your order history to view your orders.'}
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center sm:p-8">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Clock className="h-6 w-6" />
        </span>

        <span className="mt-4 inline-block rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
          Pending Payment
        </span>

        <h1 className="mt-3 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          Order Created: {order.orderNumber}
        </h1>

        <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
          Your order has been recorded and is awaiting payment. Online payment integration is
          the next step and your order will remain in <strong>Pending Payment</strong> status
          until payment is confirmed.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {isAuthenticated && (
            <Link
              to="/account/orders"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
            >
              <ShoppingBag className="h-4 w-4" />
              View My Orders
            </Link>
          )}
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] px-6 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)]"
          >
            Continue Shopping
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Order Summary */}
      <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4 text-xs">
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              <MapPin className="mr-1 inline h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              Delivery Snapshot
            </p>
            <p className="mt-1 text-[var(--text-secondary)]">
              {order.deliveryAddress.recipientName} • {order.deliveryAddress.phone}
            </p>
            <p className="text-[var(--text-secondary)]">
              {order.deliveryAddress.streetAddress}, {order.deliveryAddress.district},{' '}
              {order.deliveryAddress.province}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[var(--text-muted)]">Placed on</p>
            <p className="font-semibold text-[var(--text-primary)]">
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {order.sellerOrders.map((so) => (
            <div key={so.id} className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-magenta)]">
                <Store className="h-3.5 w-3.5" />
                {so.sellerType === 'PLATFORM' ? 'TRENDY Official' : so.sellerName}
              </p>
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3">
                {so.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {item.productName} × {item.quantity}
                      </p>
                      {item.variantTitle && (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.variantTitle}
                        </p>
                      )}
                    </div>
                    <span className="font-heading font-semibold text-[var(--text-primary)]">
                      {formatRwf(item.lineTotalRwf)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-4 text-xs">
          <div className="flex justify-between text-[var(--text-secondary)]">
            <span>Subtotal</span>
            <span className="font-heading font-semibold text-[var(--text-primary)]">
              {formatRwf(order.subtotalRwf)}
            </span>
          </div>
          <div className="flex justify-between text-[var(--text-secondary)]">
            <span>Delivery Fee</span>
            <span>
              {order.deliveryFeeConfigured
                ? formatRwf(order.deliveryFeeRwf)
                : 'To be confirmed before payment'}
            </span>
          </div>
          <div className="flex justify-between pt-2 text-sm font-bold text-[var(--text-primary)]">
            <span>Total</span>
            <span className="font-heading text-base">{formatRwf(order.totalRwf)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
