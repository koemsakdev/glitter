export type OrderSource = 'in_store' | 'online';

export type OrderStatus =
    | 'awaiting_payment'
    | 'pending'
    | 'paid'
    | 'processing'
    | 'shipped'
    | 'completed'
    | 'cancelled'
    | 'expired'
    | 'refunded';

export type PaymentMethod = 'cash' | 'khqr' | 'aba';
export type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'failed';
export type OrderPaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded';

export interface OrderItem {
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

export interface OrderPayment {
    id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount: number;
    reference: string | null;
    paidAt: string | null;
}

export interface Order {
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
    voucherCode?: string | null;
    shippingCost: number;
    taxAmount: number;
    grandTotal: number;
    paymentStatus: OrderPaymentStatus;
    currency: string;
    deliveryRegion: string | null;
    deliveryRegionName: string | null;
    deliveryMethod: string | null;
    deliveryMethodName: string | null;
    deliveryAddress: string | null;
    deliveryLat: number | null;
    deliveryLng: number | null;
    paymentMethod: string | null;
    paymentMethodName: string | null;
    paymentProofUrl: string | null;
    /** Transaction id the customer entered (manual bank QR payment). */
    paymentReference?: string | null;
    note: string | null;
    itemCount: number;
    items: OrderItem[];
    payments: OrderPayment[];
    createdAt: string;
    updatedAt: string;
}

export type OrderListItem = Omit<Order, 'items' | 'payments'>;

/** Extra context for the order page (GET /api/orders/:id/insights). */
export interface OrderInsights {
    customer: {
        matchedBy: 'account' | 'phone';
        orders: number;
        spent: number;
        firstOrderAt: string | null;
        lastOrderAt: string | null;
        recent: {
            id: string;
            orderNumber: string;
            status: OrderStatus;
            grandTotal: number;
            createdAt: string;
        }[];
    } | null;
    /** Sellable stock now at the order's branch, by variant id. */
    stock: Record<string, number>;
}

export interface OrderListResponse {
    data: OrderListItem[];
    total: number;
    page: number;
    limit: number;
}

export interface OrderStats {
    totalOrders: number;
    todayOrders: number;
    todayRevenue: number;
    statusCounts: Record<OrderStatus, number>;
}

export interface OrderQuery {
    page?: number;
    limit?: number;
    source?: OrderSource;
    status?: OrderStatus;
    branchId?: string;
    search?: string;
    paymentStatus?: OrderPaymentStatus;
    /** Inclusive local dates 'YYYY-MM-DD'. */
    from?: string;
    to?: string;
    sortBy?: OrderSortBy;
    sortOrder?: 'ASC' | 'DESC';
}

/** Columns the order list can be sorted by (server-side). */
export type OrderSortBy =
    | 'createdAt'
    | 'orderNumber'
    | 'grandTotal'
    | 'status'
    | 'paymentStatus'
    | 'customerName'
    | 'source'
    | 'branchName';

export interface OrderItemInput {
    productVariantId: string;
    quantity: number;
}

export interface PaymentInput {
    method: PaymentMethod;
    amount: number;
    reference?: string;
}

export interface CreateOrderPayload {
    source: OrderSource;
    branchId: string;
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    note?: string;
    discountTotal?: number;
    shippingCost?: number;
    taxAmount?: number;
    items: OrderItemInput[];
    payments?: PaymentInput[];
}

/**
 * Allowed status transitions per source (mirrors the backend). Used to render
 * only valid next-status options in the dashboard.
 */
export const ORDER_TRANSITIONS: Record<
    OrderSource,
    Partial<Record<OrderStatus, OrderStatus[]>>
> = {
    online: {
        pending: ['paid', 'processing', 'cancelled'],
        paid: ['processing', 'shipped', 'completed', 'cancelled'],
        processing: ['shipped', 'completed', 'cancelled'],
        shipped: ['completed', 'refunded'],
        completed: ['refunded'],
    },
    in_store: {
        completed: ['refunded'],
    },
};
