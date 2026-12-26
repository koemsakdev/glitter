import type {
  DeliveryMethod,
  DeliveryRegion,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderSource,
  OrderStatus,
} from '../entities/order.entity';
import type { PaymentMethod, PaymentStatus } from '../entities/payment.entity';

export interface OrderItemResponse {
  id: string;
  productId: string;
  productVariantId: string;
  productName: string;
  productImageUrl: string | null;
  variantSku: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface PaymentResponse {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  reference: string | null;
  paidAt: Date | null;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  source: OrderSource;
  status: OrderStatus;
  branchId: string;
  branchName: string | null;
  customerId: string | null;
  cashierId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  subtotal: number;
  discountTotal: number;
  shippingCost: number;
  taxAmount: number;
  grandTotal: number;
  paymentStatus: OrderPaymentStatus;
  currency: string;
  deliveryRegion: DeliveryRegion | null;
  deliveryRegionName: string | null;
  deliveryMethod: DeliveryMethod | null;
  deliveryMethodName: string | null;
  deliveryAddress: string | null;
  deliveryLat: number | null;
  deliveryLng: number | null;
  paymentMethod: OrderPaymentMethod | null;
  paymentMethodName: string | null;
  paymentProofUrl: string | null;
  /** Transaction id the customer entered (manual QR payment). */
  paymentReference: string | null;
  voucherCode: string | null;
  note: string | null;
  itemCount: number;
  items: OrderItemResponse[];
  payments: PaymentResponse[];
  createdAt: Date;
  updatedAt: Date;
}

/** List rows omit the heavy items/payments arrays. */
export type OrderListItem = Omit<OrderResponse, 'items' | 'payments'>;

export interface OrderListResponse {
  data: OrderListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface OrderDetailResponse {
  data: OrderResponse;
  /** Only when an online order is placed: the guest's key to it. */
  accessToken?: string;
}

/** Extra context shown on the dashboard order page. */
export interface OrderInsightsResponse {
  data: {
    /** The customer's history with the shop (null for anonymous walk-ins). */
    customer: {
      /** How the customer's other orders were found. */
      matchedBy: 'account' | 'phone';
      orders: number;
      /** Sum of orders that weren't cancelled/refunded. */
      spent: number;
      firstOrderAt: string | null;
      lastOrderAt: string | null;
      /** Their latest other orders (newest first). */
      recent: {
        id: string;
        orderNumber: string;
        status: string;
        grandTotal: number;
        createdAt: string;
      }[];
    } | null;
    /** Sellable stock right now at the order's branch, by variant id. */
    stock: Record<string, number>;
  };
}

export interface OrderStatsResponse {
  totalOrders: number;
  todayOrders: number;
  todayRevenue: number;
  statusCounts: Record<OrderStatus, number>;
}
