export interface DashboardStatsResponse {
  products: {
    total: number;
    active: number;
    draft: number;
    outOfStock: number;
    archived: number;
    discontinued: number;
  };
  brands: {
    total: number;
    active: number;
  };
  categories: {
    total: number;
  };
  variants: {
    totalStockUnits: number;
    outOfStockCount: number;
    lowStockCount: number;
  };
  recentProducts: Array<{
    id: string;
    nameEn: string;
    nameKm: string;
    sku: string;
    price: number;
    status: string;
    totalStock: number;
    primaryImageUrl: string | null;
    createdAt: Date;
  }>;
  lowStockVariants: Array<{
    id: string;
    variantSku: string;
    size: string | null;
    color: string | null;
    colorHex: string | null;
    quantityInStock: number;
    productId: string;
    productNameEn: string;
    productNameKm: string;
  }>;
  recentlyUpdated: Array<{
    id: string;
    nameEn: string;
    nameKm: string;
    sku: string;
    price: number;
    status: string;
    primaryImageUrl: string | null;
    updatedAt: Date;
  }>;
  topBrands: Array<{
    id: string;
    name: string;
    logoUrl: string | null;
    productCount: number;
  }>;
  topCategories: Array<{
    id: string;
    nameEn: string;
    nameKm: string;
    iconUrl: string | null;
    productCount: number;
  }>;
  inventory: {
    totalValue: number;
    averagePrice: number;
    averageStockPerProduct: number;
  };
  bestSelling: Array<{
    id: string;
    nameEn: string;
    nameKm: string;
    sku: string;
    price: number;
    primaryImageUrl: string | null;
    count: number;
  }>;
  mostBought: Array<{
    id: string;
    nameEn: string;
    nameKm: string;
    sku: string;
    price: number;
    primaryImageUrl: string | null;
    count: number;
  }>;
  sales: {
    revenue: number;
    orders: number;
    avgOrderValue: number;
    prevRevenue: number;
    prevOrders: number;
    pendingOrders: number;
    customers: number;
    /** Most recent real sale (any date), ISO — null if none yet. */
    lastSaleAt: string | null;
    /** Checkouts in the window that expired unpaid (not counted as sales). */
    abandonedCheckouts: number;
  };
  /** Revenue + orders per branch in the window. */
  salesByBranch: Array<{
    branchId: string;
    name: string;
    orders: number;
    revenue: number;
  }>;
  /** Online vs in-store split in the window. */
  salesBySource: Array<{
    source: 'online' | 'in_store';
    orders: number;
    revenue: number;
  }>;
  /** Sales rung up per staff member in the window (top 6). */
  staffSales: Array<{
    id: string;
    name: string;
    role: string;
    orders: number;
    revenue: number;
  }>;
  range: {
    from: string;
    to: string;
    granularity: 'day' | 'week' | 'month';
  };
  ordersByStatus: {
    pending: number;
    paid: number;
    processing: number;
    shipped: number;
    completed: number;
    cancelled: number;
    refunded: number;
  };
  salesSeries: Array<{ day: string; orders: number; revenue: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string | null;
    grandTotal: number;
    status: string;
    source: string;
    createdAt: Date;
  }>;
}
