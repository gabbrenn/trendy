import { ArrowLeft, MapPin, Package, ShoppingBag, Store } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { shoppingApi } from '../../../services/shoppingApi';
import type { OrderStatus, OrderSummary } from '../../../types/shopping';
import { formatRwf } from '../../../utils/format';

const STATUS_BADGE: Record<OrderStatus, { label: string; classes: string }> = {
  PENDING_PAYMENT: {
    label: 'Pending Payment',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CONFIRMED: {
    label: 'Confirmed',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function AccountOrdersPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { accessToken } = useAuth();

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      if (orderId) {
        const order = await shoppingApi.getMyOrder(accessToken, orderId);
        setSelectedOrder(order);
      } else {
        const res = await shoppingApi.listMyOrders(accessToken, { limit: 25 });
        setOrders(res.items);
        setSelectedOrder(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, orderId]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  if (loading) {
    return (
      <div className="rounded-xl border border-[#ebdfe5] bg-white p-8 text-center text-xs text-[#705561]">
        Loading orders...
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
        {orderId && (
          <Link
            to="/account/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b52e65] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Orders
          </Link>
        )}
      </div>
    );
  }

  if (orderId && selectedOrder) {
    const badge = STATUS_BADGE[selectedOrder.status];
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/account/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#705561] hover:text-[#b52e65]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Orders
            </Link>
            <h1 className="mt-1.5 text-xl font-bold text-[#1f1218]">
              Order {selectedOrder.orderNumber}
            </h1>
            <p className="text-xs text-[#705561]">
              Placed on {new Date(selectedOrder.createdAt).toLocaleString()}
            </p>
          </div>
          <span
            className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${badge.classes}`}
          >
            {badge.label}
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            {selectedOrder.sellerOrders.map((so) => (
              <div
                key={so.id}
                className="rounded-xl border border-[#ebdfe5] bg-white p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#f1e7ec] pb-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#49152d]">
                    <Store className="h-3.5 w-3.5 text-[#b52e65]" />
                    {so.sellerType === 'PLATFORM' ? 'TRENDY Official' : so.sellerName}
                  </span>
                  <span className="font-semibold text-[#1f1218]">
                    {formatRwf(so.subtotalRwf)}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {so.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <Link
                          to={`/products/${item.productSlug}`}
                          className="font-semibold text-[#1f1218] hover:text-[#b52e65]"
                        >
                          {item.productName}
                        </Link>
                        {item.variantTitle && (
                          <p className="text-[11px] text-[#705561]">
                            Option: {item.variantTitle}
                          </p>
                        )}
                        <p className="text-[11px] text-[#705561]">
                          {formatRwf(item.unitPriceRwf)} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-bold text-[#1f1218]">
                        {formatRwf(item.lineTotalRwf)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-[#ebdfe5] bg-white p-4 text-xs space-y-2">
              <p className="font-bold text-[#1f1218]">
                <MapPin className="mr-1 inline h-3.5 w-3.5 text-[#b52e65]" />
                Delivery Address
              </p>
              <p className="font-medium text-[#1f1218]">
                {selectedOrder.deliveryAddress.recipientName}
              </p>
              <p className="text-[#5e4450]">{selectedOrder.deliveryAddress.phone}</p>
              <p className="text-[#5e4450]">
                {selectedOrder.deliveryAddress.streetAddress},{' '}
                {selectedOrder.deliveryAddress.district},{' '}
                {selectedOrder.deliveryAddress.province}
              </p>
            </div>

            <div className="rounded-xl border border-[#ebdfe5] bg-white p-4 text-xs space-y-2">
              <p className="font-bold text-[#1f1218]">Totals</p>
              <div className="flex justify-between text-[#5e4450]">
                <span>Subtotal</span>
                <span>{formatRwf(selectedOrder.subtotalRwf)}</span>
              </div>
              <div className="flex justify-between text-[#5e4450]">
                <span>Delivery</span>
                <span>
                  {selectedOrder.deliveryFeeConfigured
                    ? formatRwf(selectedOrder.deliveryFeeRwf)
                    : 'To be confirmed'}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#f1e7ec] pt-2 text-sm font-bold text-[#1f1218]">
                <span>Total</span>
                <span>{formatRwf(selectedOrder.totalRwf)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#1f1218]">My Orders</h1>
        <p className="mt-1 text-xs text-[#705561]">
          Review your placed orders, items, and payment status.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#ebdfe5] bg-white px-6 py-12 text-center">
          <ShoppingBag className="h-10 w-10 text-[#c4aeb8]" />
          <p className="mt-3 text-sm font-semibold text-[#1f1218]">No orders yet</p>
          <p className="mt-1 text-xs text-[#705561]">
            Browse TRENDY to place your first discreet order.
          </p>
          <Link
            to="/shop"
            className="mt-4 rounded-full bg-[#b52e65] px-5 py-2 text-xs font-semibold text-white hover:bg-[#9b2454]"
          >
            Explore Shop
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const badge = STATUS_BADGE[order.status];
            const totalItems = order.sellerOrders.reduce(
              (sum, so) => sum + so.items.reduce((s, i) => s + i.quantity, 0),
              0,
            );
            return (
              <Link
                key={order.id}
                to={`/account/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#ebdfe5] bg-white p-4 transition-colors hover:border-[#b52e65]"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <Package className="h-4 w-4 text-[#b52e65]" />
                    <span className="text-sm font-bold text-[#1f1218]">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#705561]">
                    {new Date(order.createdAt).toLocaleDateString()} • {totalItems} item
                    {totalItems === 1 ? '' : 's'} • {order.sellerOrders.length} store
                    {order.sellerOrders.length === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-bold text-[#1f1218]">
                    {formatRwf(order.totalRwf)}
                  </p>
                  <span className="text-[11px] font-semibold text-[#b52e65]">
                    View Details →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
