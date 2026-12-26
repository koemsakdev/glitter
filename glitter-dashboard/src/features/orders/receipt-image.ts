import QRCode from 'qrcode';
import type { Order } from '@/types/order';

/**
 * Draws an order receipt as an image sized for a thermal POS
 * printer: 576 dots wide for 80 mm paper, 384 dots for 58 mm (203 dpi).
 * POS machines print images directly (or via their printer app), so this is
 * more reliable than an HTML/PDF print.
 */

export type ReceiptPaper = '58' | '80';
export type ReceiptLang = 'en' | 'km';

export interface ReceiptOptions {
    paper: ReceiptPaper;
    lang: ReceiptLang;
    showLogo: boolean;
    showItemDetails: boolean;
}

export interface ReceiptShop {
    name: string;
    logoUrl: string | null;
    /** Logo corner rounding in % of its size (the store's brand setting). */
    logoRadius: number;
    branchName: string;
    address: string;
    phone: string;
    /** Social pages, printed as QR codes (paper can't be clicked). */
    socials: { name: string; url: string }[];
}

/** Printer dots per line for each paper width. */
export const RECEIPT_DOTS: Record<ReceiptPaper, number> = {
    '58': 384,
    '80': 576,
};
/** Printable width in mm (paper minus the printer's margins). */
export const RECEIPT_PRINT_MM: Record<ReceiptPaper, number> = {
    '58': 48,
    '80': 72,
};

const L = {
    en: {
        receipt: 'RECEIPT',
        order: 'Order',
        date: 'Date',
        customer: 'Customer',
        phone: 'Phone',
        type: 'Type',
        inStore: 'In-store',
        online: 'Online',
        delivery: 'Delivery',
        deliverTo: 'Deliver to',
        items: 'Items',
        qty: 'Qty',
        subtotal: 'Subtotal',
        discount: 'Discount',
        shipping: 'Shipping',
        tax: 'Tax',
        total: 'TOTAL',
        payment: 'Payment',
        paid: 'PAID',
        unpaid: 'UNPAID',
        partial: 'PARTLY PAID',
        refunded: 'REFUNDED',
        cancelled: 'CANCELLED',
        note: 'Note',
        thanks: 'Thank you for shopping with us!',
        scan: 'Scan to follow us',
        itemsCount: (n: number) => `${n} item${n === 1 ? '' : 's'}`,
        cash: 'Cash',
        khqr: 'KHQR',
        aba: 'ABA',
    },
    km: {
        receipt: 'វិក្កយបត្រ',
        order: 'លេខបញ្ជាទិញ',
        date: 'កាលបរិច្ឆេទ',
        customer: 'អតិថិជន',
        phone: 'ទូរស័ព្ទ',
        type: 'ប្រភេទ',
        inStore: 'ក្នុងហាង',
        online: 'អនឡាញ',
        delivery: 'ដឹកជញ្ជូន',
        deliverTo: 'ដឹកទៅ',
        items: 'ទំនិញ',
        qty: 'ចំនួន',
        subtotal: 'សរុបរង',
        discount: 'បញ្ចុះតម្លៃ',
        shipping: 'ថ្លៃដឹក',
        tax: 'ពន្ធ',
        total: 'សរុប',
        payment: 'ការទូទាត់',
        paid: 'បានបង់',
        unpaid: 'មិនទាន់បង់',
        partial: 'បង់ខ្លះ',
        refunded: 'បានសងប្រាក់វិញ',
        cancelled: 'បានបោះបង់',
        note: 'កំណត់ចំណាំ',
        thanks: 'សូមអរគុណសម្រាប់ការគាំទ្រ!',
        scan: 'ស្កេនដើម្បីតាមដានយើង',
        itemsCount: (n: number) => `ទំនិញ ${n}`,
        cash: 'សាច់ប្រាក់',
        khqr: 'KHQR',
        aba: 'ABA',
    },
} as const;

const money = (n: number) =>
    `$${Number(n).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

function receiptDate(value: string) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
    });
}

type Ctx = CanvasRenderingContext2D;
type Align = 'left' | 'center' | 'right';
interface TextStyle {
    size: number;
    weight?: 400 | 600 | 700 | 800;
    align?: Align;
    mono?: boolean;
}

/** Records drawing steps (measured once), then paints them on a canvas of
 *  exactly the right height. */
class ReceiptBuilder {
    private ops: { h: number; draw: (ctx: Ctx, y: number) => void }[] = [];
    readonly inner: number;

    constructor(
        private measure: Ctx,
        readonly width: number,
        readonly pad: number,
        private family: string,
        private monoFamily: string,
    ) {
        this.inner = width - pad * 2;
    }

    font(s: TextStyle) {
        return `${s.weight ?? 400} ${s.size}px ${s.mono ? this.monoFamily : this.family}`;
    }

    /** Split text into lines that fit `max` px (word-aware, works for Khmer). */
    wrap(text: string, s: TextStyle, max: number): string[] {
        this.measure.font = this.font(s);
        const fits = (t: string) => this.measure.measureText(t).width <= max;
        const out: string[] = [];
        for (const para of text.split('\n')) {
            const words =
                typeof Intl !== 'undefined' && 'Segmenter' in Intl
                    ? [
                          ...new Intl.Segmenter(undefined, {
                              granularity: 'word',
                          }).segment(para),
                      ].map((x) => x.segment)
                    : para.split(/(\s+)/);
            let line = '';
            for (const w of words) {
                if (fits(line + w)) {
                    line += w;
                    continue;
                }
                if (line.trim()) out.push(line.trimEnd());
                line = w.trimStart();
                // A single word longer than the line: break it by letters.
                while (!fits(line) && line.length > 1) {
                    let cut = line.length - 1;
                    while (cut > 1 && !fits(line.slice(0, cut))) cut--;
                    out.push(line.slice(0, cut));
                    line = line.slice(cut);
                }
            }
            if (line.trim() || out.length === 0) out.push(line.trimEnd());
        }
        return out;
    }

    gap(h: number) {
        this.ops.push({ h, draw: () => {} });
    }

    text(text: string, s: TextStyle) {
        if (!text) return;
        const lh = Math.round(s.size * 1.38);
        for (const line of this.wrap(text, s, this.inner)) {
            this.ops.push({
                h: lh,
                draw: (ctx, y) => {
                    ctx.font = this.font(s);
                    ctx.textAlign = s.align ?? 'left';
                    const x =
                        s.align === 'center'
                            ? this.width / 2
                            : s.align === 'right'
                              ? this.width - this.pad
                              : this.pad;
                    ctx.fillText(line, x, y + lh / 2);
                },
            });
        }
    }

    /** Left text (wraps) + right text on the first line. */
    row(left: string, right: string, s: TextStyle, rightStyle?: TextStyle) {
        const rs = rightStyle ?? s;
        this.measure.font = this.font(rs);
        const rw = right ? this.measure.measureText(right).width : 0;
        const lines = this.wrap(left, s, this.inner - rw - (right ? 12 : 0));
        const lh = Math.round(Math.max(s.size, rs.size) * 1.38);
        lines.forEach((line, i) => {
            this.ops.push({
                h: lh,
                draw: (ctx, y) => {
                    ctx.textAlign = 'left';
                    ctx.font = this.font(s);
                    ctx.fillText(line, this.pad, y + lh / 2);
                    if (i === 0 && right) {
                        ctx.textAlign = 'right';
                        ctx.font = this.font(rs);
                        ctx.fillText(right, this.width - this.pad, y + lh / 2);
                    }
                },
            });
        });
    }

    rule(kind: 'dashed' | 'solid' | 'double' = 'dashed', space = 10) {
        const h = space * 2 + (kind === 'double' ? 6 : 2);
        this.ops.push({
            h,
            draw: (ctx, y) => {
                ctx.save();
                ctx.lineWidth = 2;
                if (kind === 'dashed') ctx.setLineDash([8, 6]);
                const line = (yy: number) => {
                    ctx.beginPath();
                    ctx.moveTo(this.pad, yy);
                    ctx.lineTo(this.width - this.pad, yy);
                    ctx.stroke();
                };
                line(y + space + 1);
                if (kind === 'double') line(y + space + 5);
                ctx.restore();
            },
        });
    }

    /** White text in a solid black box — stands out on thermal paper. */
    stamp(text: string, size: number) {
        this.measure.font = this.font({ size, weight: 800 });
        const w = this.measure.measureText(text).width + size * 1.4;
        const h = Math.round(size * 1.9);
        this.ops.push({
            h,
            draw: (ctx, y) => {
                const x = (this.width - w) / 2;
                ctx.fillRect(x, y, w, h);
                ctx.fillStyle = '#fff';
                ctx.font = this.font({ size, weight: 800 });
                ctx.textAlign = 'center';
                ctx.fillText(text, this.width / 2, y + h / 2 + 1);
                ctx.fillStyle = '#000';
            },
        });
    }

    /** The shop logo in its own colours, with the store's corner rounding. */
    image(
        img: HTMLImageElement,
        maxW: number,
        maxH: number,
        radiusPct: number,
    ) {
        const r = Math.min(maxW / img.width, maxH / img.height, 1.5);
        const w = Math.round(img.width * r);
        const h = Math.round(img.height * r);
        const radius =
            (Math.min(w, h) * Math.max(0, Math.min(50, radiusPct))) / 100;
        this.ops.push({
            h,
            draw: (ctx, y) => {
                const x = Math.round((this.width - w) / 2);
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(x + radius, y);
                ctx.arcTo(x + w, y, x + w, y + h, radius);
                ctx.arcTo(x + w, y + h, x, y + h, radius);
                ctx.arcTo(x, y + h, x, y, radius);
                ctx.arcTo(x, y, x + w, y, radius);
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(img, x, y, w, h);
                ctx.restore();
            },
        });
    }

    /** QR codes side by side (wrapping to new rows), each with its name. */
    qrCodes(
        items: { name: string; url: string }[],
        target: number,
        s: TextStyle,
    ) {
        const codes = items.flatMap(({ name, url }) => {
            try {
                const { modules } = QRCode.create(url, {
                    errorCorrectionLevel: 'M',
                });
                // Whole dots per module keep the edges sharp for scanning.
                const dot = Math.max(3, Math.round(target / modules.size));
                return [{ name, modules, dot, px: dot * modules.size }];
            } catch {
                return []; // link too long for a QR code
            }
        });
        if (codes.length === 0) return;
        // Scanners need 4 blank modules around a code; neighbours share it.
        const blank = Math.max(...codes.map((c) => c.dot * 4));
        const cellMin = Math.max(...codes.map((c) => c.px)) + blank;
        const perRow = Math.max(1, Math.floor((this.width - blank) / cellMin));
        const labelH = Math.round(s.size * 1.38);
        for (let i = 0; i < codes.length; i += perRow) {
            const row = codes.slice(i, i + perRow);
            const cell = Math.min(this.width / row.length, cellMin * 1.25);
            const left = (this.width - cell * row.length) / 2;
            const codeH = Math.max(...row.map((c) => c.px));
            const quiet = Math.max(...row.map((c) => c.dot * 4));
            this.ops.push({
                h: quiet + codeH + quiet + labelH,
                draw: (ctx, y) => {
                    row.forEach((c, n) => {
                        const cx = left + cell * (n + 0.5);
                        const x0 = Math.round(cx - c.px / 2);
                        const y0 = Math.round(y) + quiet;
                        const { size, data } = c.modules;
                        for (let my = 0; my < size; my++)
                            for (let mx = 0; mx < size; mx++)
                                if (data[my * size + mx])
                                    ctx.fillRect(
                                        x0 + mx * c.dot,
                                        y0 + my * c.dot,
                                        c.dot,
                                        c.dot,
                                    );
                        ctx.font = this.font(s);
                        ctx.textAlign = 'center';
                        ctx.fillText(
                            this.wrap(c.name, s, cell - 8)[0],
                            cx,
                            y0 + codeH + quiet + labelH / 2,
                        );
                    });
                },
            });
        }
    }

    paint(): HTMLCanvasElement {
        const height = this.ops.reduce((n, o) => n + o.h, 0) + this.pad;
        const canvas = document.createElement('canvas');
        canvas.width = this.width;
        canvas.height = Math.ceil(height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#000';
        ctx.textBaseline = 'middle';
        let y = this.pad;
        for (const op of this.ops) {
            op.draw(ctx, y);
            y += op.h;
        }
        return canvas;
    }
}

function fontFamily() {
    const page =
        typeof document !== 'undefined'
            ? getComputedStyle(document.body).fontFamily
            : '';
    return `${page ? `${page}, ` : ''}"Noto Sans Khmer", "Khmer OS Siemreap", "Khmer OS", Arial, sans-serif`;
}

export async function renderReceipt(
    order: Order,
    shop: ReceiptShop,
    opts: ReceiptOptions,
): Promise<HTMLCanvasElement> {
    const tx = L[opts.lang];
    const width = RECEIPT_DOTS[opts.paper];
    const k = width / 576; // scale for 58 mm paper
    const sz = (n: number) => Math.round(n * Math.max(k, 0.72));
    const pad = Math.round(16 * k);
    const family = fontFamily();
    try {
        await document.fonts?.ready;
    } catch {
        /* ignore */
    }

    const measure = document.createElement('canvas').getContext('2d')!;
    const b = new ReceiptBuilder(
        measure,
        width,
        pad,
        family,
        `ui-monospace, Menlo, Consolas, "Courier New", monospace`,
    );

    const S = {
        tiny: sz(19),
        small: sz(22),
        body: sz(25),
        big: sz(32),
        huge: sz(44),
    };

    // ── Shop header ──
    if (opts.showLogo && shop.logoUrl) {
        const img = await loadImage(shop.logoUrl);
        if (img) {
            b.image(img, Math.round(width * 0.3), sz(112), shop.logoRadius);
            b.gap(sz(10));
        }
    }
    b.text(shop.name, { size: S.big, weight: 800, align: 'center' });
    if (shop.branchName)
        b.text(shop.branchName, {
            size: S.small,
            weight: 600,
            align: 'center',
        });
    if (shop.address) b.text(shop.address, { size: S.tiny, align: 'center' });
    if (shop.phone)
        b.text(`${tx.phone}: ${shop.phone}`, { size: S.tiny, align: 'center' });

    b.rule('double', sz(12));
    b.text(tx.receipt, { size: S.big, weight: 800, align: 'center' });
    b.text(`#${order.orderNumber}`, {
        size: S.body,
        weight: 700,
        align: 'center',
        mono: true,
    });
    b.gap(sz(6));

    // ── Order info ──
    const info = { size: S.small };
    const infoR = { size: S.small, weight: 600 as const };
    b.row(tx.date, receiptDate(order.createdAt), info, infoR);
    b.row(
        tx.type,
        order.source === 'online'
            ? `${tx.online}${order.deliveryMethodName ? ` - ${order.deliveryMethodName}` : ''}`
            : tx.inStore,
        info,
        infoR,
    );
    if (order.customerName) b.row(tx.customer, order.customerName, info, infoR);
    if (order.customerPhone) b.row(tx.phone, order.customerPhone, info, infoR);

    // ── Items ──
    b.rule('dashed', sz(10));
    const units = order.items.reduce((n, it) => n + it.quantity, 0);
    b.row(
        tx.items,
        tx.itemsCount(units),
        { size: S.small, weight: 700 },
        {
            size: S.small,
            weight: 700,
        },
    );
    b.gap(sz(4));
    order.items.forEach((item, i) => {
        if (i > 0) b.gap(sz(8));
        b.row(item.productName, money(item.lineTotal), {
            size: S.body,
            weight: 700,
        });
        const color =
            item.color && !item.color.startsWith('#') ? item.color : '';
        const variant = [item.size, color].filter(Boolean).join(' / ');
        b.text(
            `  ${item.quantity} x ${money(item.unitPrice)}${variant ? `   ${variant}` : ''}`,
            { size: S.small },
        );
        if (opts.showItemDetails && item.variantSku)
            b.text(`  ${item.variantSku}`, { size: S.tiny, mono: true });
    });

    // ── Totals ──
    b.rule('dashed', sz(10));
    const sum = { size: S.body };
    b.row(tx.subtotal, money(order.subtotal), sum);
    if (order.discountTotal > 0)
        b.row(
            `${tx.discount}${order.voucherCode ? ` (${order.voucherCode})` : ''}`,
            `-${money(order.discountTotal)}`,
            sum,
        );
    if (order.shippingCost > 0)
        b.row(tx.shipping, money(order.shippingCost), sum);
    if (order.taxAmount > 0) b.row(tx.tax, money(order.taxAmount), sum);
    b.rule('solid', sz(8));
    b.row(tx.total, money(order.grandTotal), {
        size: S.huge,
        weight: 800,
    });
    b.rule('solid', sz(8));

    // ── Payment ──
    const method =
        order.payments.length > 0
            ? [
                  ...new Set(
                      order.payments.map((p) => tx[p.method] ?? p.method),
                  ),
              ].join(' + ')
            : /khqr|aba/i.test(
                    `${order.paymentMethod ?? ''} ${order.paymentMethodName ?? ''}`,
                )
              ? 'ABA KHQR'
              : (order.paymentMethodName ?? '').replace(
                    /\s*\([^)]*\)\s*$/,
                    '',
                ) ||
                (order.paymentMethod ?? '');
    if (method) b.row(tx.payment, method, { size: S.small }, infoR);
    for (const p of order.payments) {
        if (order.payments.length > 1)
            b.row(`  ${tx[p.method] ?? p.method}`, money(p.amount), {
                size: S.small,
            });
    }
    b.gap(sz(10));
    const stamp =
        order.status === 'cancelled'
            ? tx.cancelled
            : order.paymentStatus === 'paid'
              ? tx.paid
              : order.paymentStatus === 'refunded'
                ? tx.refunded
                : order.paymentStatus === 'partial'
                  ? tx.partial
                  : tx.unpaid;
    b.stamp(stamp, S.big);

    // ── Delivery ──
    if (order.deliveryAddress) {
        b.rule('dashed', sz(10));
        b.text(tx.deliverTo, { size: S.small, weight: 700 });
        b.text(order.deliveryAddress, { size: S.small });
    }
    if (order.note) {
        b.rule('dashed', sz(10));
        b.text(`${tx.note}: ${order.note}`, { size: S.small });
    }

    // ── Footer ──
    b.rule('dashed', sz(12));
    b.text(tx.thanks, { size: S.body, weight: 700, align: 'center' });
    if (shop.socials.length > 0) {
        b.text(tx.scan, { size: S.tiny, align: 'center' });
        // 150 dots is about 19 mm on paper.
        b.qrCodes(shop.socials, 150, { size: S.tiny, weight: 600 });
    }
    b.gap(sz(24)); // room before the paper cutter

    return b.paint();
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))),
            'image/png',
        ),
    );
}

/**
 * Print just the receipt image at the paper's real width. Works with
 * Android POS machines (Sunmi, etc.) whose built-in printer is set up as
 * the system printer, and with USB thermal printers.
 */
export function printReceiptImage(
    dataUrl: string,
    paper: ReceiptPaper,
    heightPx: number,
) {
    const widthMm = RECEIPT_PRINT_MM[paper];
    const pageMm = Number(paper);
    const heightMm = Math.ceil((heightPx / RECEIPT_DOTS[paper]) * widthMm) + 2;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    Object.assign(iframe.style, {
        position: 'fixed',
        right: '0',
        bottom: '0',
        width: '0',
        height: '0',
        border: '0',
    });
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
        iframe.remove();
        return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><title>Receipt</title><style>
@page { size: ${pageMm}mm ${heightMm}mm; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
img { display: block; width: ${widthMm}mm; margin: 0 auto; image-rendering: pixelated; }
</style></head><body><img src="${dataUrl}" alt="" /></body></html>`);
    doc.close();
    const img = doc.querySelector('img');
    const go = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1000);
    };
    if (img && !img.complete) img.onload = go;
    else go();
}
