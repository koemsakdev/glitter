import type { OrderStatus } from '../orders/entities/order.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { BrandEntity } from '../brands/entities/brand.entity';
import { CategoryEntity } from '../category/entities/category.entity';
import { ProductEntity } from '../products/entities/product.entity';
import { ProductVariantEntity } from '../product-variants/entities/product-variant.entity';
import { OrderEntity } from '../orders/entities/order.entity';
import { UserEntity } from '../users/entities/user.entity';
import type { DashboardStatsResponse } from './types/dashboard.type';

/** Orders in these states never count toward revenue. */
// Not sales — same rule as Reports: unpaid KHQR checkouts (awaiting payment,
// then expired) never count, nor do cancelled / refunded orders.
const REVENUE_EXCLUDED = [
  'cancelled',
  'refunded',
  'awaiting_payment',
  'expired',
];
const RECENT_ORDERS_LIMIT = 6;

const LOW_STOCK_THRESHOLD = 10;
const RECENT_PRODUCTS_LIMIT = 5;
const LOW_STOCK_VARIANTS_LIMIT = 5;
const TOP_BRANDS_LIMIT = 5;
const TOP_CATEGORIES_LIMIT = 5;
const RECENTLY_UPDATED_LIMIT = 5;
const RECENT_UPDATE_WINDOW_DAYS = 7;
const TOP_PRODUCTS_LIMIT = 5;

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepo: Repository<ProductEntity>,
    @InjectRepository(BrandEntity)
    private readonly brandRepo: Repository<BrandEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(ProductVariantEntity)
    private readonly variantRepo: Repository<ProductVariantEntity>,
    @InjectRepository(OrderEntity)
    private readonly orderRepo: Repository<OrderEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  /**
   * The stats are ~12 aggregate queries. Admins revisit the dashboard often and
   * the client polls in the background, so we memoize each date-range's payload
   * for a short window — turning most requests into a single in-memory read. A
   * concurrent burst also shares one in-flight computation (no thundering herd).
   */
  private static readonly CACHE_TTL_MS = 20_000;
  private cache = new Map<
    string,
    { at: number; data: DashboardStatsResponse }
  >();
  private inFlight = new Map<string, Promise<DashboardStatsResponse>>();

  async getStats(
    range?: {
      from?: string;
      to?: string;
    },
    /** Limit sales figures to one branch (managers; admin's branch filter). */
    branchId?: string,
  ): Promise<DashboardStatsResponse> {
    const win = this.resolveWindow(range);
    const key = `${win.from.getTime()}|${win.to.getTime()}|${branchId ?? 'all'}`;
    const now = Date.now();

    const cached = this.cache.get(key);
    if (cached && now - cached.at < DashboardService.CACHE_TTL_MS) {
      return cached.data;
    }
    const existing = this.inFlight.get(key);
    if (existing) return existing;

    const p = this.computeStats(win, branchId)
      .then((data) => {
        this.cache.set(key, { at: Date.now(), data });
        return data;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });
    this.inFlight.set(key, p);
    return p;
  }

  /** Resolve a from/to range into concrete bounds + a sensible chart step. */
  private resolveWindow(range?: { from?: string; to?: string }): {
    from: Date;
    to: Date;
    granularity: 'day' | 'week' | 'month';
  } {
    const now = new Date();
    const to = range?.to
      ? new Date(`${range.to}T23:59:59.999`)
      : new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          23,
          59,
          59,
          999,
        );
    let from: Date;
    if (range?.from) {
      from = new Date(`${range.from}T00:00:00`);
    } else {
      from = new Date(now);
      from.setDate(now.getDate() - 29);
      from.setHours(0, 0, 0, 0);
    }
    if (from > to) from = new Date(to.getTime() - 86_400_000);

    const dayCount = Math.max(
      1,
      Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1,
    );
    const granularity =
      dayCount <= 45 ? 'day' : dayCount <= 240 ? 'week' : 'month';
    return { from, to, granularity };
  }

  private async computeStats(
    win: {
      from: Date;
      to: Date;
      granularity: 'day' | 'week' | 'month';
    },
    branchId?: string,
  ): Promise<DashboardStatsResponse> {
    const { from, to, granularity } = win;
    const [
      productCounts,
      brandCounts,
      categoryTotal,
      variantStats,
      recentProducts,
      lowStockVariants,
      recentlyUpdated,
      topBrands,
      topCategories,
      inventory,
      bestSelling,
      mostBought,
      sales,
      ordersByStatus,
      salesSeries,
      recentOrders,
      staffSales,
      salesByBranch,
      salesBySource,
    ] = await Promise.all([
      this.getProductCounts(),
      this.getBrandCounts(),
      this.categoryRepo.count(),
      this.getVariantStats(branchId),
      this.getRecentProducts(),
      this.getLowStockVariants(branchId),
      this.getRecentlyUpdatedProducts(),
      this.getTopBrands(),
      this.getTopCategories(),
      this.getInventoryStats(branchId),
      this.getTopProducts('SUM(oi.quantity)', from, to, branchId),
      this.getTopProducts('COUNT(DISTINCT oi.order_id)', from, to, branchId),
      this.getSales(from, to, branchId),
      this.getOrdersByStatus(from, to, branchId),
      this.getSalesSeries(from, to, granularity, branchId),
      this.getRecentOrders(branchId),
      this.getStaffSales(from, to, branchId),
      this.getSalesByBranch(from, to, branchId),
      this.getSalesBySource(from, to, branchId),
    ]);

    return {
      products: productCounts,
      brands: brandCounts,
      categories: { total: categoryTotal },
      variants: variantStats,
      recentProducts,
      lowStockVariants,
      recentlyUpdated,
      topBrands,
      topCategories,
      inventory,
      bestSelling,
      mostBought,
      sales,
      ordersByStatus,
      salesSeries,
      recentOrders,
      staffSales,
      salesByBranch,
      salesBySource,
      range: {
        from: this.localDay(from),
        to: this.localDay(to),
        granularity,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Sales analytics — the headline of the dashboard
  // ---------------------------------------------------------------------------

  /** Local 'YYYY-MM-DD' so day buckets line up with the admin's calendar. */
  private localDay(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /** Revenue + orders in the window, with the preceding equal-length window. */
  private async getSales(from: Date, to: Date, branchId?: string) {
    const spanMs = to.getTime() - from.getTime();
    const prevTo = new Date(from.getTime() - 1);
    const prevFrom = new Date(from.getTime() - spanMs - 1);

    const sumBetween = async (a: Date, b: Date) => {
      const row = await this.orderRepo
        .createQueryBuilder('o')
        .select('COALESCE(SUM(o.grand_total), 0)', 'revenue')
        .addSelect('COUNT(*)', 'orders')
        .where('o.status NOT IN (:...ex)', { ex: REVENUE_EXCLUDED })
        .andWhere('o.created_at BETWEEN :a AND :b', { a, b })
        .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', { branchId })
        .getRawOne<{ revenue: string; orders: string }>();
      return {
        revenue: parseFloat(row?.revenue ?? '0'),
        orders: parseInt(row?.orders ?? '0', 10),
      };
    };

    const [cur, prev, pendingOrders, customers, last, abandoned] =
      await Promise.all([
        sumBetween(from, to),
        sumBetween(prevFrom, prevTo),
        this.orderRepo.count({
          where: { status: 'pending', ...(branchId ? { branchId } : {}) },
        }),
        this.userRepo.count({ where: { role: 'customer' } }),
        // Most recent real sale (any date) — lets the home explain an empty
        // period ("last sale was Nov 19").
        this.orderRepo
          .createQueryBuilder('o')
          .select('MAX(o.created_at)', 'at')
          .where('o.status NOT IN (:...ex)', { ex: REVENUE_EXCLUDED })
          .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', {
            branchId,
          })
          .getRawOne<{ at: Date | null }>(),
        // KHQR checkouts that expired unpaid in the window (not sales).
        this.orderRepo
          .createQueryBuilder('o')
          .where("o.status = 'expired'")
          .andWhere('o.created_at BETWEEN :a AND :b', { a: from, b: to })
          .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', {
            branchId,
          })
          .getCount(),
      ]);

    return {
      revenue: cur.revenue,
      orders: cur.orders,
      avgOrderValue: cur.orders > 0 ? cur.revenue / cur.orders : 0,
      prevRevenue: prev.revenue,
      prevOrders: prev.orders,
      pendingOrders,
      customers,
      lastSaleAt: last?.at ? new Date(last.at).toISOString() : null,
      abandonedCheckouts: abandoned,
    };
  }

  /** Revenue + orders per branch in the window (every active branch). */
  private async getSalesByBranch(from: Date, to: Date, branchId?: string) {
    const rows = await this.orderRepo.manager.query<
      { id: string; name: string; orders: string; revenue: string }[]
    >(
      `SELECT b.id, b."branchNameEn" AS name,
              COUNT(o.id) AS orders,
              COALESCE(SUM(o.grand_total), 0) AS revenue
         FROM branches b
         LEFT JOIN orders o
           ON o.branch_id = b.id
          AND o.created_at BETWEEN $1 AND $2
          AND o.status::text <> ALL($3::text[])
        WHERE b.deleted_at IS NULL ${branchId ? 'AND b.id = $4' : ''}
        GROUP BY b.id, b."branchNameEn"
        ORDER BY revenue DESC`,
      [from, to, REVENUE_EXCLUDED, ...(branchId ? [branchId] : [])],
    );
    return rows.map((r) => ({
      branchId: r.id,
      name: r.name,
      orders: parseInt(r.orders, 10),
      revenue: parseFloat(r.revenue),
    }));
  }

  /** Online vs in-store split of sales in the window. */
  private async getSalesBySource(from: Date, to: Date, branchId?: string) {
    const rows = await this.orderRepo
      .createQueryBuilder('o')
      .select('o.source', 'source')
      .addSelect('COUNT(*)', 'orders')
      .addSelect('COALESCE(SUM(o.grand_total), 0)', 'revenue')
      .where('o.status NOT IN (:...ex)', { ex: REVENUE_EXCLUDED })
      .andWhere('o.created_at BETWEEN :from AND :to', { from, to })
      .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', { branchId })
      .groupBy('o.source')
      .getRawMany<{ source: string; orders: string; revenue: string }>();
    return (['online', 'in_store'] as const).map((source) => {
      const r = rows.find((x) => x.source === source);
      return {
        source,
        orders: r ? parseInt(r.orders, 10) : 0,
        revenue: r ? parseFloat(r.revenue) : 0,
      };
    });
  }

  /** Sales rung up by each staff member (in-store / cashier orders). */
  private async getStaffSales(from: Date, to: Date, branchId?: string) {
    const rows = await this.orderRepo
      .createQueryBuilder('o')
      .innerJoin('o.cashier', 'u')
      .select('u.id', 'id')
      .addSelect('u.full_name', 'name')
      .addSelect('u.role', 'role')
      .addSelect('COUNT(*)', 'orders')
      .addSelect('COALESCE(SUM(o.grand_total), 0)', 'revenue')
      .where('o.status NOT IN (:...ex)', { ex: REVENUE_EXCLUDED })
      .andWhere('o.created_at BETWEEN :from AND :to', { from, to })
      .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', { branchId })
      .groupBy('u.id')
      .addGroupBy('u.full_name')
      .addGroupBy('u.role')
      .orderBy('revenue', 'DESC')
      .limit(6)
      .getRawMany<{
        id: string;
        name: string | null;
        role: string;
        orders: string;
        revenue: string;
      }>();
    return rows.map((r) => ({
      id: r.id,
      name: r.name ?? '',
      role: r.role,
      orders: parseInt(r.orders, 10),
      revenue: parseFloat(r.revenue),
    }));
  }

  private async getOrdersByStatus(from: Date, to: Date, branchId?: string) {
    const rows = await this.orderRepo
      .createQueryBuilder('o')
      .select('o.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('o.created_at BETWEEN :from AND :to', { from, to })
      .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', { branchId })
      .groupBy('o.status')
      .getRawMany<{ status: string; count: string }>();

    const counts = {
      pending: 0,
      paid: 0,
      processing: 0,
      shipped: 0,
      completed: 0,
      cancelled: 0,
      refunded: 0,
    };
    rows.forEach((r) => {
      if (r.status in counts) {
        counts[r.status as keyof typeof counts] = parseInt(r.count, 10);
      }
    });
    return counts;
  }

  /** Revenue + order count per bucket across the window (zero-filled). */
  private async getSalesSeries(
    from: Date,
    to: Date,
    granularity: 'day' | 'week' | 'month',
    branchId?: string,
  ) {
    const rows = await this.orderRepo
      .createQueryBuilder('o')
      .select('o.created_at', 'createdAt')
      .addSelect('o.grand_total', 'grandTotal')
      .where('o.status NOT IN (:...ex)', { ex: REVENUE_EXCLUDED })
      .andWhere('o.created_at BETWEEN :from AND :to', { from, to })
      .andWhere(branchId ? 'o.branch_id = :branchId' : '1=1', { branchId })
      .getRawMany<{ createdAt: Date; grandTotal: string }>();

    const bucketKey = (d: Date): string => {
      if (granularity === 'day') return this.localDay(d);
      if (granularity === 'week') {
        const s = new Date(d);
        const dow = (s.getDay() + 6) % 7; // Monday-start
        s.setDate(s.getDate() - dow);
        s.setHours(0, 0, 0, 0);
        return this.localDay(s);
      }
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    };

    const map = new Map<string, { orders: number; revenue: number }>();
    for (const r of rows) {
      const k = bucketKey(new Date(r.createdAt));
      const b = map.get(k) ?? { orders: 0, revenue: 0 };
      b.orders += 1;
      b.revenue += parseFloat(r.grandTotal ?? '0');
      map.set(k, b);
    }

    // Walk buckets from the window start to its end so gaps show as zero.
    const cursor = new Date(from);
    if (granularity === 'day') {
      cursor.setHours(0, 0, 0, 0);
    } else if (granularity === 'week') {
      const dow = (cursor.getDay() + 6) % 7;
      cursor.setDate(cursor.getDate() - dow);
      cursor.setHours(0, 0, 0, 0);
    } else {
      cursor.setDate(1);
      cursor.setHours(0, 0, 0, 0);
    }

    const series: Array<{ day: string; orders: number; revenue: number }> = [];
    let guard = 0;
    while (cursor <= to && guard < 400) {
      const k = bucketKey(cursor);
      const b = map.get(k) ?? { orders: 0, revenue: 0 };
      series.push({ day: k, orders: b.orders, revenue: b.revenue });
      if (granularity === 'day') cursor.setDate(cursor.getDate() + 1);
      else if (granularity === 'week') cursor.setDate(cursor.getDate() + 7);
      else cursor.setMonth(cursor.getMonth() + 1);
      guard++;
    }

    // For very long windows (e.g. "all time"), drop the empty run before the
    // first real sale so the chart starts where the data does — keeps fixed
    // short ranges (7/30 days) intact.
    if (series.length > 60) {
      const first = series.findIndex((p) => p.revenue > 0 || p.orders > 0);
      if (first > 1) return series.slice(first - 1);
    }
    return series;
  }

  private async getRecentOrders(branchId?: string) {
    const orders = await this.orderRepo.find({
      // Unpaid KHQR checkouts aren't real orders yet — keep them off the home.
      where: {
        status: Not(In(['awaiting_payment', 'expired'] as OrderStatus[])),
        ...(branchId ? { branchId } : {}),
      },
      order: { createdAt: 'DESC' },
      take: RECENT_ORDERS_LIMIT,
    });
    return orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      grandTotal: Number(o.grandTotal),
      status: o.status,
      source: o.source,
      createdAt: o.createdAt,
    }));
  }

  /**
   * Top products ranked by an order_items aggregate. `metricSql` is a fixed,
   * code-controlled expression (e.g. SUM(oi.quantity) for units sold, or
   * COUNT(DISTINCT oi.order_id) for how many orders bought it).
   */
  private async getTopProducts(
    metricSql: string,
    from?: Date,
    to?: Date,
    branchId?: string,
  ): Promise<
    Array<{
      id: string;
      nameEn: string;
      nameKm: string;
      sku: string;
      price: number;
      primaryImageUrl: string | null;
      count: number;
    }>
  > {
    // Build WHERE from parameterised conditions (window and/or branch).
    const params: unknown[] = [TOP_PRODUCTS_LIMIT];
    const where: string[] = [];
    if (from && to) {
      params.push(from, to);
      where.push(
        `o.created_at BETWEEN $${params.length - 1} AND $${params.length}`,
      );
    }
    if (branchId) {
      params.push(branchId);
      where.push(`o.branch_id = $${params.length}`);
    }
    const rows: Array<{ product_id: string; metric: string }> =
      await this.productRepo.query(
        `SELECT oi.product_id, ${metricSql} AS metric
         FROM order_items oi
         ${where.length ? 'JOIN orders o ON o.id = oi.order_id' : ''}
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         GROUP BY oi.product_id
         ORDER BY metric DESC
         LIMIT $1`,
        params,
      );
    const ids = rows.map((r) => r.product_id);
    if (ids.length === 0) return [];

    const products = await this.productRepo.find({ where: { id: In(ids) } });
    const byId = new Map(products.map((p) => [p.id, p]));

    const primaryImages = await this.productRepo.manager
      .createQueryBuilder()
      .select('img.image_url', 'imageUrl')
      .addSelect('img.product_id', 'productId')
      .from('product_images', 'img')
      .where('img.product_id IN (:...ids)', { ids })
      .andWhere(`img.image_type = 'primary'`)
      .getRawMany<{ imageUrl: string; productId: string }>();
    const imageByProductId = new Map<string, string>();
    primaryImages.forEach((row) =>
      imageByProductId.set(row.productId, row.imageUrl),
    );

    return rows
      .map((r) => {
        const p = byId.get(r.product_id);
        if (!p) return null;
        return {
          id: p.id,
          nameEn: p.nameEn,
          nameKm: p.nameKm,
          sku: p.sku,
          price: parseFloat(p.price),
          primaryImageUrl: imageByProductId.get(p.id) ?? null,
          count: Number(r.metric),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }

  private async getProductCounts() {
    // Group by status in a single query
    const rows = await this.productRepo
      .createQueryBuilder('p')
      .select('p.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('p.status')
      .getRawMany<{ status: string; count: string }>();

    const counts: Record<string, number> = {};
    rows.forEach((r) => {
      counts[r.status] = parseInt(r.count, 10);
    });

    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
    return {
      total,
      active: counts['active'] ?? 0,
      draft: counts['draft'] ?? 0,
      outOfStock: counts['out_of_stock'] ?? 0,
      archived: counts['archived'] ?? 0,
      discontinued: counts['discontinued'] ?? 0,
    };
  }

  private async getBrandCounts() {
    const [total, active] = await Promise.all([
      this.brandRepo.count(),
      this.brandRepo.count({ where: { status: 'active' } }),
    ]);
    return { total, active };
  }

  /**
   * Variants query + the stock column to use. With a branch, only variants
   * that branch carries count, using that branch's quantity; otherwise the
   * variant's total across all branches.
   */
  private stockQuery(branchId?: string) {
    const qb = this.variantRepo.createQueryBuilder('v');
    if (!branchId) return { qb, qty: 'v.quantity_in_stock' };
    qb.innerJoin(
      'inventory_branch',
      'ib',
      'ib.product_variant_id = v.id AND ib.branch_id = :branchId AND ib.deleted_at IS NULL',
      { branchId },
    );
    return { qb, qty: 'ib.quantity_available' };
  }

  private async getVariantStats(branchId?: string) {
    // Use raw aggregates for efficiency
    const { qb, qty } = this.stockQuery(branchId);
    const result = await qb
      .select(`COALESCE(SUM(${qty}), 0)`, 'total')
      .addSelect(
        `SUM(CASE WHEN ${qty} = 0 THEN 1 ELSE 0 END)`,
        'out_of_stock_count',
      )
      .addSelect(
        `SUM(CASE WHEN ${qty} > 0 AND ${qty} < :threshold THEN 1 ELSE 0 END)`,
        'low_stock_count',
      )
      .setParameter('threshold', LOW_STOCK_THRESHOLD)
      .getRawOne<{
        total: string;
        out_of_stock_count: string;
        low_stock_count: string;
      }>();

    return {
      totalStockUnits: parseInt(result?.total ?? '0', 10),
      outOfStockCount: parseInt(result?.out_of_stock_count ?? '0', 10),
      lowStockCount: parseInt(result?.low_stock_count ?? '0', 10),
    };
  }

  private async getRecentProducts() {
    const products = await this.productRepo.find({
      order: { createdAt: 'DESC' },
      take: RECENT_PRODUCTS_LIMIT,
    });

    // Fetch primary images for these products in one batch
    const productIds = products.map((p) => p.id);
    if (productIds.length === 0) return [];

    const primaryImages = await this.productRepo.manager
      .createQueryBuilder()
      .select('img.image_url', 'imageUrl')
      .addSelect('img.product_id', 'productId')
      .from('product_images', 'img')
      .where('img.product_id IN (:...productIds)', { productIds })
      .andWhere(`img.image_type = 'primary'`)
      .getRawMany<{ imageUrl: string; productId: string }>();

    const imageByProductId = new Map<string, string>();
    primaryImages.forEach((row) => {
      imageByProductId.set(row.productId, row.imageUrl);
    });

    return products.map((p) => ({
      id: p.id,
      nameEn: p.nameEn,
      nameKm: p.nameKm,
      sku: p.sku,
      price: parseFloat(p.price),
      status: p.status,
      totalStock: p.totalStock,
      primaryImageUrl: imageByProductId.get(p.id) ?? null,
      createdAt: p.createdAt,
    }));
  }

  /**
   * Stock alerts for the staff home (cashiers included): the low-stock
   * variants and the out-of-stock count, for one branch or all.
   */
  async getStockAlerts(branchId?: string) {
    const [lowStock, variants] = await Promise.all([
      this.getLowStockVariants(branchId),
      this.getVariantStats(branchId),
    ]);
    return {
      lowStock,
      lowStockCount: variants.lowStockCount,
      outOfStockCount: variants.outOfStockCount,
    };
  }

  private async getLowStockVariants(branchId?: string) {
    // Variants with stock between 1 and threshold-1, joined with product info
    const { qb, qty } = this.stockQuery(branchId);
    const rows = await qb
      .innerJoin('v.product', 'p')
      .select([
        'v.id AS id',
        'v.variant_sku AS "variantSku"',
        'v.size AS size',
        'v.color AS color',
        'v.color_hex AS "colorHex"',
        `${qty} AS "quantityInStock"`,
        'p.id AS "productId"',
        'p.name_en AS "productNameEn"',
        'p.name_km AS "productNameKm"',
      ])
      .andWhere(`${qty} > 0`)
      .andWhere(`${qty} < :threshold`, {
        threshold: LOW_STOCK_THRESHOLD,
      })
      .orderBy(qty, 'ASC')
      .limit(LOW_STOCK_VARIANTS_LIMIT)
      .getRawMany<{
        id: string;
        variantSku: string;
        size: string | null;
        color: string | null;
        colorHex: string | null;
        quantityInStock: string | number;
        productId: string;
        productNameEn: string;
        productNameKm: string;
      }>();

    return rows.map((r) => ({
      id: r.id,
      variantSku: r.variantSku,
      size: r.size,
      color: r.color,
      colorHex: r.colorHex,
      quantityInStock:
        typeof r.quantityInStock === 'string'
          ? parseInt(r.quantityInStock, 10)
          : r.quantityInStock,
      productId: r.productId,
      productNameEn: r.productNameEn,
      productNameKm: r.productNameKm,
    }));
  }

  /**
   * Top 5 products updated in the last 7 days (excludes brand-new ones — they appear in "Recent").
   */
  private async getRecentlyUpdatedProducts() {
    const sinceDate = new Date();
    sinceDate.setDate(sinceDate.getDate() - RECENT_UPDATE_WINDOW_DAYS);

    const products = await this.productRepo
      .createQueryBuilder('p')
      .where('p.updated_at > :since', { since: sinceDate })
      // Exclude products whose updated_at equals created_at (just created, not edited)
      .andWhere("p.updated_at > p.created_at + interval '1 minute'")
      .orderBy('p.updated_at', 'DESC')
      .limit(RECENTLY_UPDATED_LIMIT)
      .getMany();

    if (products.length === 0) return [];

    const productIds = products.map((p) => p.id);
    const primaryImages = await this.productRepo.manager
      .createQueryBuilder()
      .select('img.image_url', 'imageUrl')
      .addSelect('img.product_id', 'productId')
      .from('product_images', 'img')
      .where('img.product_id IN (:...productIds)', { productIds })
      .andWhere(`img.image_type = 'primary'`)
      .getRawMany<{ imageUrl: string; productId: string }>();

    const imageByProductId = new Map<string, string>();
    primaryImages.forEach((row) => {
      imageByProductId.set(row.productId, row.imageUrl);
    });

    return products.map((p) => ({
      id: p.id,
      nameEn: p.nameEn,
      nameKm: p.nameKm,
      sku: p.sku,
      price: parseFloat(p.price),
      status: p.status,
      primaryImageUrl: imageByProductId.get(p.id) ?? null,
      updatedAt: p.updatedAt,
    }));
  }

  /**
   * Top 5 brands by number of products.
   */
  private async getTopBrands() {
    const rows = await this.brandRepo
      .createQueryBuilder('b')
      .leftJoin('products', 'p', 'p.brand_id = b.id')
      .select('b.id', 'id')
      .addSelect('b.name', 'name')
      .addSelect('b.logo_url', 'logoUrl')
      .addSelect('COUNT(p.id)', 'productCount')
      .groupBy('b.id')
      .orderBy('"productCount"', 'DESC')
      .limit(TOP_BRANDS_LIMIT)
      .getRawMany<{
        id: string;
        name: string;
        logoUrl: string | null;
        productCount: string;
      }>();

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      logoUrl: r.logoUrl,
      productCount: parseInt(r.productCount, 10),
    }));
  }

  /**
   * Top 5 categories by number of products.
   */
  private async getTopCategories() {
    const rows = await this.categoryRepo
      .createQueryBuilder('c')
      .leftJoin('products', 'p', 'p.category_id = c.id')
      .select('c.id', 'id')
      .addSelect('c.nameEn', 'nameEn')
      .addSelect('c.nameKm', 'nameKm')
      .addSelect('c.iconUrl', 'iconUrl')
      .addSelect('COUNT(p.id)', 'productCount')
      .groupBy('c.id')
      .orderBy('"productCount"', 'DESC')
      .limit(TOP_CATEGORIES_LIMIT)
      .getRawMany<{
        id: string;
        nameEn: string;
        nameKm: string;
        iconUrl: string | null;
        productCount: string;
      }>();

    return rows.map((r) => ({
      id: r.id,
      nameEn: r.nameEn,
      nameKm: r.nameKm,
      iconUrl: r.iconUrl,
      productCount: parseInt(r.productCount, 10),
    }));
  }

  /**
   * Aggregate inventory stats — total value, averages.
   */
  private async getInventoryStats(branchId?: string) {
    // Total value: sum of (variant stock * effective price)
    // Effective price = price_override OR product.price
    const { qb, qty } = this.stockQuery(branchId);
    const valueResult = await qb
      .leftJoin('v.product', 'p')
      .select(
        `COALESCE(SUM(${qty} * COALESCE(v.price_override, p.price)), 0)`,
        'totalValue',
      )
      .addSelect(`COALESCE(SUM(${qty}), 0)`, 'units')
      .addSelect('COUNT(DISTINCT v.product_id)', 'products')
      .getRawOne<{ totalValue: string; units: string; products: string }>();

    if (branchId) {
      // Per-branch: averages over the products this branch carries.
      const priceRow = await this.productRepo
        .createQueryBuilder('p')
        .select('COALESCE(AVG(p.price), 0)', 'avgPrice')
        .where(
          `EXISTS (SELECT 1 FROM inventory_branch ib
                     JOIN product_variants pv ON pv.id = ib.product_variant_id
                    WHERE pv.product_id = p.id AND ib.branch_id = :branchId
                      AND ib.deleted_at IS NULL AND pv.deleted_at IS NULL)`,
          { branchId },
        )
        .getRawOne<{ avgPrice: string }>();
      const products = parseInt(valueResult?.products ?? '0', 10);
      return {
        totalValue: parseFloat(valueResult?.totalValue ?? '0'),
        averagePrice: parseFloat(priceRow?.avgPrice ?? '0'),
        averageStockPerProduct: products
          ? Math.round(parseInt(valueResult?.units ?? '0', 10) / products)
          : 0,
      };
    }

    // Product price stats
    const priceResult = await this.productRepo
      .createQueryBuilder('p')
      .select('COALESCE(AVG(p.price), 0)', 'avgPrice')
      .addSelect('COALESCE(AVG(p.total_stock), 0)', 'avgStock')
      .getRawOne<{ avgPrice: string; avgStock: string }>();

    return {
      totalValue: parseFloat(valueResult?.totalValue ?? '0'),
      averagePrice: parseFloat(priceResult?.avgPrice ?? '0'),
      averageStockPerProduct: Math.round(
        parseFloat(priceResult?.avgStock ?? '0'),
      ),
    };
  }
}
