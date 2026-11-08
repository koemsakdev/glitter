/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import {
  clearGuestDetails,
  readGuestDetails,
  saveGuestDetails,
} from "@/lib/guest-details";
import {
  ReviewSheet,
  type ReviewSection,
} from "@/components/checkout/review-sheet";
import { MapsLinkInput } from "@/components/ui/maps-link-input";
import { PlaceCard } from "@/components/ui/place-card";
import { reverseGeocode } from "@/lib/geocode";
import {
  isValidAddress,
  isValidName,
  isValidPhone,
  normalizeKhPhone,
} from "@/lib/phone";
import { saveGuestOrder } from "@/lib/guest-orders";
import { LOW_STOCK_AT } from "@/components/stock-hint";
import { QuantityInput } from "@/components/ui/quantity-input";
import { useLiveStock } from "@/lib/live-stock";
import { SafeImg } from "@/components/ui/safe-img";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Check,
  Clock,
  MapPin,
  ShoppingBag,
  TimerOff,
  Pencil,
  Plus,
  ChevronsUpDown,
  QrCode,
  ScanLine,
  Tag,
  Trash2,
  Loader2,
  Headphones,
  Lock,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  fileUrl,
  formatPrice,
  validateVoucher,
  type VoucherValidation,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { MapPicker } from "@/components/ui/map-picker";
import { ResponsiveModal } from "@/components/ui/responsive-modal";
import { BackLink } from "@/components/ui/back-link";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { AddressForm } from "@/components/checkout/address-form";
import { Section } from "@/components/checkout/section";
import { MethodCard } from "@/components/checkout/method-card";
import { PayIcon } from "@/components/checkout/pay-icon";
import { ManualQrPanel } from "@/components/checkout/manual-qr-panel";
import {
  OrderReceiptScreen,
  type OrderInfo,
  type VerifiedReceipt,
} from "@/components/checkout/order-receipt";
import { waitForAba, openAbaCheckout } from "@/lib/aba-payway";
import { useLang } from "@/lib/lang-context";
import { pick, tr, type Lang } from "@/lib/locale";
import type { PaymentOptionType, StoreDelivery } from "@/lib/store-config";
import type { Address, Branch } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

// Persist an in-progress KHQR session so a page refresh doesn't lose the QR.
const KHQR_STORE_KEY = "glitter_aba_khqr";

/** Drop raw hex colour codes from a variant label (e.g. "L · #FFFFFF" → "L"),
 *  since a hex string isn't meaningful to a customer on a receipt. */
function cleanVariantLabel(label: string): string {
  return label
    .split("·")
    .map((t) => t.trim())
    .filter((t) => t && !/^#?[0-9a-fA-F]{3,8}$/.test(t))
    .join(" · ");
}

/** Red outline for a field that needs fixing. */
const errorRing =
  "border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-500/70";

/** The reason a checkout field is invalid, shown right under it. */
function FieldError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

/** A checkout failure whose message is safe to show the shopper. */
class OrderError extends Error {}

export function CheckoutForm({
  branches,
  lang: initialLang,
  delivery,
  telegramUrl,
  brandName,
  logoUrl,
}: {
  branches: Branch[];
  lang: Lang;
  delivery: StoreDelivery;
  telegramUrl?: string;
  brandName?: string;
  logoUrl?: string | null;
}) {
  // Read the language from the client context so switching is instant.
  const { lang } = useLang(initialLang);
  const { items, hydrated, subtotal, clear, updateQty, removeItem } = useCart();
  const { user, loading: authLoading, authFetch } = useAuth();

  const regions = delivery.regions ?? [];
  const methods = delivery.methods ?? [];
  const payments = delivery.payments ?? [];

  const [region, setRegion] = useState<string>(regions[0]?.id ?? "");
  const [methodId, setMethodId] = useState<string>(() => {
    const firstRegion = regions[0]?.id;
    return (
      methods.find((m) => m.enabled && m.regionId === firstRegion)?.id ?? ""
    );
  });
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [branchOpen, setBranchOpen] = useState(false);
  const selectedBranch = branches.find((b) => b.id === branchId);
  // Which payment method the customer picked ('khqr' | 'cod').
  const [payMethodId, setPayMethodId] = useState<string>("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(false);
  // Bumped when a pasted Google Maps link moves the pin, to recentre the map.
  const [mapKey, setMapKey] = useState(0);
  // Field errors show once a field was left, or after a submit attempt.
  const [touched, setTouched] = useState({
    name: false,
    phone: false,
    address: false,
  });
  // "Review your order" sheet, opened by Place order.
  const [reviewOpen, setReviewOpen] = useState(false);
  const [note, setNote] = useState("");
  // Manual bank QR: the uploaded receipt + its transaction id.
  const [proofUrl, setProofUrl] = useState("");
  const [proofUploading, setProofUploading] = useState(false);
  const [txRef, setTxRef] = useState("");

  // Selected delivery method + fee (needed by voucher validation below).
  const method = methods.find((m) => m.id === methodId);
  const fee = method?.fee ?? 0;

  // Voucher / promo
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [discount, setDiscount] = useState(0);
  const [voucherName, setVoucherName] = useState<string | null>(null);
  const [voucherAuto, setVoucherAuto] = useState(false);
  const [voucherAppliesTo, setVoucherAppliesTo] = useState<
    "order" | "delivery"
  >("order");
  const [voucherMsg, setVoucherMsg] = useState("");
  const [voucherLoading, setVoucherLoading] = useState(false);

  function reasonMsg(r: VoucherValidation): string {
    switch (r.reason) {
      case "min_spend":
        return tr(lang, "voucherMinSpend").replace(
          "{amount}",
          formatPrice(r.minSpend ?? 0),
        );
      case "expired":
        return tr(lang, "voucherExpired");
      case "not_started":
        return tr(lang, "voucherNotStarted");
      case "used_up":
        return tr(lang, "voucherUsedUp");
      case "login_required":
        return tr(lang, "voucherLoginRequired");
      case "new_customer":
        return tr(lang, "voucherNewOnly");
      default:
        return tr(lang, "voucherInvalid");
    }
  }

  // Logged-in customers validate through the account endpoint so customer
  // restrictions (new customers) are evaluated; guests use the public one.
  async function runValidate(code?: string): Promise<VoucherValidation> {
    if (user) {
      try {
        const res = await authFetch("/api/account/vouchers/validate", {
          method: "POST",
          body: JSON.stringify({
            subtotal,
            code: code || undefined,
            shippingFee: fee,
          }),
        });
        if (!res.ok) return { valid: false };
        const json = (await res.json()) as { data: VoucherValidation };
        return json.data;
      } catch {
        return { valid: false };
      }
    }
    return validateVoucher(subtotal, code, fee);
  }

  // Keep the discount in sync with the subtotal: re-validate an applied code
  // (it may drop below min spend) or fetch the best automatic promo.
  useEffect(() => {
    let cancelled = false;
    async function sync() {
      if (subtotal <= 0) {
        setDiscount(0);
        setVoucherName(null);
        setVoucherAuto(false);
        return;
      }
      const result = await runValidate(appliedCode ?? undefined);
      if (cancelled) return;
      if (result.valid) {
        setDiscount(result.discount ?? 0);
        setVoucherAppliesTo(result.appliesTo ?? "order");
        setVoucherName(
          pick(lang, result.nameEn ?? "", result.nameKm ?? "") || null,
        );
        setVoucherAuto(!appliedCode);
      } else {
        if (appliedCode) {
          setAppliedCode(null);
          setVoucherMsg(reasonMsg(result));
        }
        setDiscount(0);
        setVoucherName(null);
        setVoucherAuto(false);
      }
    }
    void sync();
    return () => {
      cancelled = true;
    };
    // reasonMsg is stable enough for our purposes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, appliedCode, lang, fee]);

  async function applyVoucher() {
    const code = voucherInput.trim();
    if (!code) return;
    setVoucherLoading(true);
    setVoucherMsg("");
    const result = await runValidate(code);
    setVoucherLoading(false);
    if (result.valid) {
      setAppliedCode(code.toUpperCase());
      setDiscount(result.discount ?? 0);
      setVoucherAppliesTo(result.appliesTo ?? "order");
      setVoucherName(
        pick(lang, result.nameEn ?? "", result.nameKm ?? "") || null,
      );
      setVoucherAuto(false);
    } else {
      setVoucherMsg(reasonMsg(result));
    }
  }

  function removeVoucher() {
    setAppliedCode(null);
    setVoucherInput("");
    setVoucherMsg("");
  }

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [addressModal, setAddressModal] = useState<{
    editing: Address | null;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<string | null>(null);

  // ABA PayWay — while ABA's own checkout modal is open, poll for payment.
  const [abaPay, setAbaPay] = useState<
    | {
        mode: "ecommerce";
        tranId: string;
        orderNumber: string;
        orderId?: string;
      }
    | {
        mode: "qr";
        tranId: string;
        orderNumber: string;
        orderId?: string;
        qrImage: string;
        deeplink: string;
        amount: string;
        currency: string;
        merchantName: string;
        expiresAt: string;
      }
    | null
  >(null);
  // Cancel-confirmation step inside the locked KHQR modal.
  const [cancelConfirm, setCancelConfirm] = useState(false);
  // Inline confirm for clearing the whole cart.
  const [clearConfirm, setClearConfirm] = useState(false);
  // Portal the fixed bottom bar to <body> so a transformed ancestor (the page
  // transition) can't trap its `position: fixed`. Client-only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // KHQR countdown — once it hits 0 we stop polling ABA (bounded load).
  const [khqrLeft, setKhqrLeft] = useState(0); // seconds remaining
  const khqrExpired = abaPay?.mode === "qr" && khqrLeft <= 0;
  // Verified receipt shown on the success screen.
  const [receipt, setReceipt] = useState<VerifiedReceipt | null>(null);
  // Snapshot of the placed order, shown as a receipt on the success screen
  // (survives the cart being cleared). `paid` flips true once ABA confirms.
  const [orderInfo, setOrderInfo] = useState<OrderInfo | null>(null);

  const loadAddresses = useCallback(
    async (selectId?: string) => {
      try {
        const r = await authFetch("/api/account/addresses");
        if (!r.ok) return;
        const d = (await r.json()) as { data?: Address[] };
        const list = d.data ?? [];
        setAddresses(list);
        const pickId =
          selectId ?? (list.find((a) => a.isDefaultShipping) ?? list[0])?.id;
        if (pickId) {
          const found = list.find((a) => a.id === pickId);
          if (found) applyAddress(found);
        }
      } catch {
        // ignore
      }
    },
    [authFetch],
  );

  useEffect(() => {
    if (!user) return;
    setName((n) => n || user.fullName || "");
    setPhone((p) => p || user.phoneNumber || "");
    void loadAddresses();
  }, [user, loadAddresses]);

  // Guest: fill in the details saved on this device by an earlier order.
  const [rememberDetails, setRememberDetails] = useState(true);
  const [usedSavedDetails, setUsedSavedDetails] = useState(false);
  useEffect(() => {
    if (authLoading || user) return;
    const saved = readGuestDetails();
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName((n) => n || saved.name);
    setPhone((p) => p || saved.phone);
    setAddress((a) => a || saved.address);
    if (saved.lat != null && saved.lng != null) {
      setLat((v) => v ?? saved.lat);
      setLng((v) => v ?? saved.lng);
    }
    setUsedSavedDetails(true);
  }, [authLoading, user]);

  function forgetSavedDetails() {
    clearGuestDetails();
    setName("");
    setPhone("");
    setAddress("");
    setLat(null);
    setLng(null);
    setUsedSavedDetails(false);
  }

  // Poll ABA for payment confirmation while the modal is open. We STOP once a
  // KHQR has expired (so an abandoned popup can't inquire ABA forever) and we
  // skip while the tab is hidden (no point polling a backgrounded checkout).
  useEffect(() => {
    if (!abaPay) return;
    if (abaPay.mode === "qr" && khqrExpired) return;
    const id = setInterval(async () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      )
        return;
      try {
        const r = await fetch(
          `${API_URL}/api/payments/aba/status/${abaPay.tranId}`,
        );
        const d = (await r.json()) as {
          paid?: boolean;
          detail?: {
            tranId: string;
            apv: string;
            amount: string;
            currency: string;
            date: string;
            payer: string;
          };
        };
        if (d.paid) {
          clearInterval(id);
          clear();
          if (d.detail) setReceipt(d.detail);
          setOrderInfo((o) => (o ? { ...o, paid: true } : o));
          setAbaPay(null);
          setPlaced(abaPay.orderNumber);
        }
      } catch {
        // keep polling
      }
    }, 4000);
    return () => clearInterval(id);
  }, [abaPay, khqrExpired, clear]);

  // KHQR countdown — ticks the seconds remaining and drives expiry.
  useEffect(() => {
    if (abaPay?.mode !== "qr") return;
    const end = new Date(abaPay.expiresAt).getTime();
    const tick = () =>
      setKhqrLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [abaPay]);

  // On mobile, ABA KHQR should try to open ABA Mobile via the deeplink first;
  // the QR popup stays behind as the fallback if no app handles it. Only once
  // per transaction — never re-open the app on a page refresh/restore.
  const deeplinkedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!abaPay || abaPay.mode !== "qr" || !abaPay.deeplink) return;
    if (deeplinkedRef.current === abaPay.tranId) return;
    deeplinkedRef.current = abaPay.tranId;
    const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) window.location.href = abaPay.deeplink;
  }, [abaPay]);

  // Restore a still-valid KHQR session on mount so a refresh doesn't lose it.
  const skipPersistRef = useRef(true);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KHQR_STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        mode?: string;
        tranId?: string;
        expiresAt?: string;
      } & Record<string, unknown>;
      const secs = saved?.expiresAt
        ? Math.round((new Date(saved.expiresAt).getTime() - Date.now()) / 1000)
        : 0;
      if (saved?.mode === "qr" && saved.tranId && secs > 0) {
        // Don't auto-fire the deeplink for a restored session.
        deeplinkedRef.current = saved.tranId;
        setKhqrLeft(secs);
        setAbaPay(saved as unknown as typeof abaPay);
      } else {
        localStorage.removeItem(KHQR_STORE_KEY);
      }
    } catch {
      localStorage.removeItem(KHQR_STORE_KEY);
    }
  }, []);

  // Persist the live KHQR session (skip the first run so we don't clobber the
  // value we just restored on mount).
  useEffect(() => {
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    try {
      if (abaPay?.mode === "qr") {
        localStorage.setItem(KHQR_STORE_KEY, JSON.stringify(abaPay));
      } else {
        localStorage.removeItem(KHQR_STORE_KEY);
      }
    } catch {
      // ignore storage quota / privacy-mode errors
    }
  }, [abaPay]);

  async function deleteAddress(id: string) {
    try {
      await authFetch(`/api/account/addresses/${id}`, {
        method: "DELETE",
      });
    } catch {
      // ignore
    }
    if (selectedAddressId === id) setSelectedAddressId("");
    void loadAddresses();
  }

  // ---- derived config ----
  const available = methods.filter((m) => m.enabled && m.regionId === region);
  // Keep `methodId` valid when the region changes.
  useEffect(() => {
    if (!available.some((m) => m.id === methodId)) {
      setMethodId(available[0]?.id ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region]);

  const isPickup = method?.type === "pickup";
  // Live stock for the cart: at the pickup branch, otherwise the branch that
  // would ship it. A shopper must fix any shortage before paying.
  const { stock: liveStock, refresh: refreshStock } = useLiveStock(
    items.map((i) => i.variantId),
    isPickup ? branchId : undefined,
  );
  // While this shopper's own order holds the stock (placing it / paying), the
  // lower count isn't a shortage for them.
  const stockOf = (variantId: string) =>
    abaPay || submitting ? Infinity : (liveStock?.[variantId] ?? Infinity);
  const hasStockIssue = items.some((i) => i.quantity > stockOf(i.variantId));
  // The shopper left an unpaid KHQR checkout: give its stock back right away.
  // (A closed tab is covered by the API, which expires the hold by itself.)
  const releaseHold = useCallback(
    (orderId?: string) => {
      if (!orderId) return;
      void fetch(`${API_URL}/api/payments/aba/release`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
        keepalive: true,
      })
        .catch(() => undefined)
        .then(() => refreshStock());
    },
    [refreshStock],
  );
  const abaOrderId = abaPay?.orderId;
  useEffect(() => {
    if (khqrExpired) releaseHold(abaOrderId);
  }, [khqrExpired, abaOrderId, releaseHold]);
  const needsAddress = method?.type === "delivery";
  const rule = method?.payment ?? "prepay";
  // Discount reduces whichever part it targets, so it always comes off the
  // combined total (order promos ≤ subtotal, delivery promos ≤ fee).
  const grandTotal = Math.max(0, subtotal + fee - discount);

  // The delivery method's payment rule decides which options are listed:
  //   on_pickup → only cash (on delivery / at the store)
  //   prepay    → must pay online now (KHQR options)
  //   either    → choose an online option OR pay on delivery
  const payOnDeliveryOnly = rule === "on_pickup";
  const allowsNow = rule === "prepay" || rule === "either";
  const allowsCash = rule === "either" || payOnDeliveryOnly;

  // Enabled payment options from the admin's list. aba_khqr + aba_ecommerce
  // both pay online via ABA; cod is pay-on-receipt.
  const onlineOptions = payments.filter(
    (p) => p.enabled && (p.type === "aba_khqr" || p.type === "aba_ecommerce"),
  );
  const cashOption = payments.find((p) => p.enabled && p.type === "cod");

  const payMethods: {
    id: string;
    now: boolean;
    payType: PaymentOptionType;
    title: string;
    desc: string;
    color: string;
    Icon: typeof QrCode;
    iconUrl: string | null;
    /** manual_qr only */
    qrImageUrl?: string | null;
    accountName?: string;
    accountNumber?: string;
  }[] = [];
  if (allowsNow) {
    for (const o of onlineOptions) {
      payMethods.push({
        id: o.id,
        now: true,
        payType: o.type,
        title: pick(lang, o.nameEn, o.nameKm) || tr(lang, "payKhqrTitle"),
        desc: pick(lang, o.descEn, o.descKm) || tr(lang, "payKhqrDesc"),
        color: o.color || "#00529C",
        Icon: QrCode,
        iconUrl: fileUrl(o.iconUrl),
      });
    }
    // Manual bank QR options (scan, then upload the receipt).
    for (const o of payments.filter(
      (p) => p.enabled && p.type === "manual_qr",
    )) {
      payMethods.push({
        id: o.id,
        now: true,
        payType: "manual_qr",
        title: pick(lang, o.nameEn, o.nameKm) || tr(lang, "mqTitle"),
        desc: pick(lang, o.descEn, o.descKm) || tr(lang, "mqDesc"),
        color: o.color || "#0f766e",
        Icon: ScanLine,
        iconUrl: fileUrl(o.iconUrl),
        qrImageUrl: fileUrl(o.qrImageUrl),
        accountName: o.accountName ?? "",
        accountNumber: o.accountNumber ?? "",
      });
    }
  }
  // Cash is always listed when allowed — a cash-only method still shows it as
  // the chosen option, even if the admin hasn't added a cash payment option.
  if (allowsCash && (cashOption || payOnDeliveryOnly)) {
    const cashTitle = isPickup
      ? tr(lang, "payAtStore")
      : tr(lang, "payOnDelivery");
    const cashDesc = isPickup
      ? tr(lang, "payAtStoreHelp")
      : tr(lang, "payOnDeliveryHelp");
    payMethods.push({
      id: cashOption?.id ?? "cash",
      now: false,
      payType: "cod",
      title: cashOption
        ? pick(lang, cashOption.nameEn, cashOption.nameKm) || cashTitle
        : cashTitle,
      desc: cashOption
        ? pick(lang, cashOption.descEn, cashOption.descKm) || cashDesc
        : cashDesc,
      color: cashOption?.color || "#16a34a",
      Icon: Banknote,
      iconUrl: cashOption ? fileUrl(cashOption.iconUrl) : null,
    });
  }
  const selectedPay =
    payMethods.find((p) => p.id === payMethodId) ?? payMethods[0];
  const payNow = selectedPay?.now === true;
  const isManual = payNow && selectedPay?.payType === "manual_qr";
  // ABA (automatic) — manual bank QR is checked by staff instead.
  const usesKhqr = payNow && !isManual;

  async function uploadReceipt(file: File) {
    setProofUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch(`${API_URL}/api/orders/payment-proof`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error("upload");
      const j = (await res.json()) as { url?: string };
      setProofUrl(j.url ?? "");
    } catch {
      setError(tr(lang, "mqUploadFailed"));
    } finally {
      setProofUploading(false);
    }
  }

  // Payment options — always listed on the page, on every screen size.
  const payMethodsUI =
    payMethods.length === 0 ? (
      <p className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-300">
        {tr(lang, "noPayMethod")}
      </p>
    ) : (
      <div className="space-y-3">
        {/* Sized by the space it really has (the page column or the mobile sheet),
          not the screen: side by side only when each card fits comfortably. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-2.5">
          {payMethods.map((pm) => {
            const active = selectedPay?.id === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPayMethodId(pm.id)}
                style={{
                  borderColor: active ? pm.color : `${pm.color}59`,
                  backgroundColor: active ? `${pm.color}12` : undefined,
                  boxShadow: active ? `0 0 0 1px ${pm.color}` : undefined,
                }}
                className="relative flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all hover:opacity-95"
              >
                <span
                  style={pm.iconUrl ? undefined : { backgroundColor: pm.color }}
                  className={`flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl ${
                    pm.iconUrl ? "" : "text-white"
                  }`}
                >
                  <PayIcon iconUrl={pm.iconUrl} Icon={pm.Icon} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    title={pm.title}
                    className="truncate text-sm font-semibold leading-tight text-zinc-900 dark:text-zinc-100"
                  >
                    {pm.title}
                  </span>
                  {pm.desc && (
                    <span
                      title={pm.desc}
                      className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400"
                    >
                      {pm.desc}
                    </span>
                  )}
                </span>
                <span
                  style={
                    active
                      ? { backgroundColor: pm.color, borderColor: pm.color }
                      : undefined
                  }
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    active ? "" : "border-zinc-300 dark:border-zinc-600"
                  }`}
                >
                  {active && <Check className="size-3.5 text-white" />}
                </span>
              </button>
            );
          })}
        </div>
        {isManual && selectedPay && (
          <ManualQrPanel
            lang={lang}
            option={selectedPay}
            amount={grandTotal}
            proofUrl={proofUrl}
            uploading={proofUploading}
            onUpload={uploadReceipt}
            onClearProof={() => setProofUrl("")}
            txRef={txRef}
            onTxRef={setTxRef}
          />
        )}
      </div>
    );

  if (!hydrated) {
    return <div className="mx-auto max-w-6xl px-4 py-16" />;
  }

  if (placed !== null) {
    return (
      <OrderReceiptScreen
        lang={lang}
        placed={placed}
        orderInfo={orderInfo}
        receipt={receipt}
        brandName={brandName}
        logoUrl={logoUrl}
        telegramUrl={telegramUrl}
        isGuest={!user}
      />
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="px-4 pt-4 max-md:pt-[calc(env(safe-area-inset-top)+0.85rem)]">
          <BackLink lang={lang} fallbackHref="/products" />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
          {/* layered icon */}
          <div className="relative flex size-28 items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-(--brand)/10" />
            <span className="absolute inset-[0.6rem] rounded-full bg-(--brand)/10" />
            <ShoppingBag
              className="relative size-11 text-(--brand)"
              strokeWidth={1.5}
            />
          </div>
          <h1 className="mt-7 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            {tr(lang, "cartEmpty")}
          </h1>
          <p className="mt-2 max-w-[15rem] text-sm text-zinc-500 dark:text-zinc-400">
            {tr(lang, "cartEmptyHelp")}
          </p>
          <Link
            href="/products"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-(--brand) px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] hover:shadow-md active:scale-95"
          >
            <ShoppingBag className="size-4" />
            {tr(lang, "continueShopping")}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  function applyAddress(a: Address) {
    setSelectedAddressId(a.id);
    setName(a.recipientName);
    setPhone(a.recipientPhone);
    setAddress([a.streetAddress, a.landmark].filter(Boolean).join(" — "));
    setLat(a.latitude ? Number(a.latitude) : null);
    setLng(a.longitude ? Number(a.longitude) : null);
  }

  // Per-field problems (shown under each field) — same rules as the API.
  const fieldErrors = {
    name: !name.trim()
      ? tr(lang, "nameRequired")
      : !isValidName(name)
        ? tr(lang, "nameInvalid")
        : "",
    phone: !phone.trim()
      ? tr(lang, "phoneRequired")
      : !isValidPhone(phone)
        ? tr(lang, "invalidPhone")
        : "",
    address: !needsAddress
      ? ""
      : !address.trim()
        ? tr(lang, "addressRequired")
        : !isValidAddress(address)
          ? tr(lang, "addressShort")
          : "",
  };
  const showFieldError = (f: keyof typeof fieldErrors) =>
    touched[f] ? fieldErrors[f] : "";

  function validateCheckout(): string | null {
    if (hasStockIssue) return tr(lang, "stockChangedBody");
    // Saved-address users pick a validated address instead of typing one.
    if (!user || !needsAddress) {
      const firstBad = fieldErrors.name || fieldErrors.phone;
      if (firstBad) return firstBad;
    }
    if (!user && fieldErrors.address) return fieldErrors.address;
    if (user && needsAddress && !address.trim())
      return tr(lang, "addressRequired");
    if (isPickup && !branchId) return tr(lang, "branchRequired");
    if (payMethods.length === 0) return tr(lang, "noPayMethod");
    if (isManual) {
      if (!proofUrl) return tr(lang, "mqProofRequired");
    }
    return null;
  }

  // Place order → check everything, then show the review sheet.
  function handlePay() {
    setError("");
    setTouched({ name: true, phone: true, address: true });
    const err = validateCheckout();
    if (err) {
      setError(err);
      if (Object.values(fieldErrors).some(Boolean)) scrollToSection("info");
      return;
    }
    setReviewOpen(true);
  }

  function scrollToSection(section: ReviewSection | "info") {
    const target =
      section === "items"
        ? null
        : document.getElementById(
            section === "contact" || section === "info"
              ? "co-info"
              : `co-${section}`,
          );
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Create the order and kick off the chosen payment. Called from the sheet.
  async function placeOrder() {
    setError("");
    const useLiveKhqr = usesKhqr;
    setSubmitting(true);
    try {
      const regionObj = regions.find((r) => r.id === region);
      const body = JSON.stringify({
        deliveryRegion: region,
        deliveryRegionName: regionObj?.nameEn ?? region,
        deliveryMethod: methodId,
        deliveryMethodName: method?.nameEn ?? method?.nameKm ?? methodId,
        branchId: isPickup ? branchId : undefined,
        customerName: name.trim(),
        customerPhone: normalizeKhPhone(phone) ?? phone.trim(),
        deliveryAddress: needsAddress ? address.trim() : undefined,
        deliveryLat: needsAddress && lat != null ? lat : undefined,
        deliveryLng: needsAddress && lng != null ? lng : undefined,
        paymentMethod: isManual
          ? "manual_qr"
          : usesKhqr
            ? "khqr"
            : isPickup
              ? "on_pickup"
              : "cod",
        paymentMethodName: isManual
          ? selectedPay?.title
          : usesKhqr
            ? "ABA KHQR"
            : isPickup
              ? tr(lang, "payAtStore")
              : tr(lang, "payOnDelivery"),
        paymentProofUrl: isManual ? proofUrl : undefined,
        paymentReference: isManual ? txRef.trim() : undefined,
        voucherCode: appliedCode ?? undefined,
        note: note.trim() || undefined,
        items: items.map((i) => ({
          productVariantId: i.variantId,
          quantity: i.quantity,
        })),
      });

      const res = user
        ? await authFetch("/api/account/orders", {
            method: "POST",
            body,
          })
        : await fetch(`${API_URL}/api/orders/online`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
          });
      if (!res.ok) {
        // Surface the API's reason (e.g. '"X" is out of stock') to the shopper,
        // and refresh stock so the cart shows what to change.
        void refreshStock();
        const e = (await res.json().catch(() => ({}))) as {
          message?: string | string[];
        };
        const msg = Array.isArray(e.message) ? e.message[0] : e.message;
        throw new OrderError(msg || tr(lang, "orderFailed"));
      }
      const json: {
        data?: { orderNumber?: string; id?: string };
        accessToken?: string;
      } = await res.json();
      const orderId = json.data?.id ?? "";
      const orderNumber = json.data?.orderNumber ?? orderId;
      // No account: remember it on this device so the shopper can follow it
      // from the account page. (An unpaid KHQR checkout only shows once paid.)
      if (!user && json.data?.orderNumber && json.accessToken) {
        saveGuestOrder({ orderNumber, token: json.accessToken, id: orderId });
      }
      // Guest: remember (or forget) the details for the next order.
      if (!user) {
        if (rememberDetails) {
          saveGuestDetails({
            name: name.trim(),
            phone: normalizeKhPhone(phone) ?? phone.trim(),
            address: needsAddress ? address.trim() : "",
            lat: needsAddress ? lat : null,
            lng: needsAddress ? lng : null,
          });
        } else {
          clearGuestDetails();
        }
      }

      // Snapshot the order so the success screen has data even after the cart
      // is cleared (and for COD, which has no ABA receipt).
      setOrderInfo({
        orderNumber,
        date: new Date().toISOString(),
        customerName: name.trim(),
        customerPhone: phone.trim(),
        deliveryAddress: needsAddress ? address.trim() : undefined,
        pickupBranch:
          isPickup && selectedBranch
            ? pick(
                lang,
                selectedBranch.branchNameEn,
                selectedBranch.branchNameKm,
              )
            : undefined,
        subtotal,
        fee,
        discount,
        total: grandTotal,
        paymentName: isManual
          ? (selectedPay?.title ?? "")
          : usesKhqr
            ? (selectedPay?.title ?? "ABA KHQR")
            : isPickup
              ? tr(lang, "payAtStore")
              : tr(lang, "payOnDelivery"),
        deliveryName:
          pick(lang, method?.nameEn ?? "", method?.nameKm ?? "") || methodId,
        payNow: usesKhqr,
        paid: false,
        reviewing: isManual,
        items: items.map((i) => ({
          name: pick(lang, i.nameEn, i.nameKm),
          variant: cleanVariantLabel(i.variantLabel ?? ""),
          colorHex: i.colorHex ?? null,
          size: i.size,
          colorName: i.colorName,
          qty: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.unitPrice * i.quantity,
        })),
      });

      // Online ABA payment:
      //   1. ABA's embedded checkout (JS bridge, checkout2-0.js) — only when
      //      the merchant profile supports it (the API checks with ABA).
      //   2. Otherwise our own KHQR dialog (QR image + ABA Mobile deeplink).
      if (useLiveKhqr && orderId) {
        // 1 — embedded checkout. Returns true if ABA's popup opened.
        const startBridge = async (): Promise<boolean> => {
          const res = await fetch(`${API_URL}/api/payments/aba/checkout`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId }),
          });
          if (!res.ok) return false;
          const qd = (await res.json()) as {
            data?: {
              mode?: "bridge" | "qr";
              actionUrl?: string;
              fields?: Record<string, string>;
            };
          };
          if (
            qd.data?.mode !== "bridge" ||
            !qd.data.actionUrl ||
            !qd.data.fields?.tran_id
          ) {
            return false; // merchant can't use the bridge → our dialog
          }
          await waitForAba();
          // The bridge script may fail to load (network / blocker).
          if (!openAbaCheckout(qd.data.actionUrl, qd.data.fields)) return false;
          setAbaPay({
            mode: "ecommerce",
            tranId: qd.data.fields.tran_id,
            orderNumber,
            orderId,
          });
          return true;
        };

        // 2 — our KHQR dialog. Returns true if the QR was shown.
        const startQrDialog = async (): Promise<boolean> => {
          const qr = await fetch(`${API_URL}/api/payments/aba/khqr`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId }),
          });
          if (!qr.ok) return false;
          const qd = (await qr.json()) as {
            data?: {
              tranId: string;
              qrImage?: string;
              deeplink?: string;
              amount?: string;
              currency?: string;
              merchantName?: string;
              expiresAt?: string;
              lifetimeMinutes?: number;
            };
          };
          if (!qd.data?.tranId || !qd.data.qrImage) return false;
          const expiresAt =
            qd.data.expiresAt ??
            new Date(Date.now() + 5 * 60_000).toISOString();
          setCancelConfirm(false);
          setKhqrLeft(
            Math.max(
              1,
              Math.round((new Date(expiresAt).getTime() - Date.now()) / 1000),
            ),
          );
          setAbaPay({
            mode: "qr",
            tranId: qd.data.tranId,
            orderNumber,
            orderId,
            qrImage: qd.data.qrImage,
            deeplink: qd.data.deeplink ?? "",
            amount: qd.data.amount ?? "",
            currency: qd.data.currency ?? "USD",
            merchantName: qd.data.merchantName ?? "",
            expiresAt,
          });
          return true;
        };

        if (await startBridge()) return;
        if (await startQrDialog()) return;

        // Payment couldn't be started — this is a pay-first order, so it
        // is NOT placed. Keep the cart, show an error, and release its stock.
        releaseHold(orderId);
        setError(tr(lang, "abaPayFailed"));
        return;
      }

      clear();
      setPlaced(orderNumber);
    } catch (err) {
      setError(
        err instanceof OrderError ? err.message : tr(lang, "orderFailed"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 text-sm outline-none transition-all placeholder:text-zinc-400 focus:border-(--brand) focus:bg-white focus:ring-4 focus:ring-(--brand)/10 dark:border-zinc-700 dark:bg-zinc-800/40 dark:focus:bg-zinc-900";
  const labelClass =
    "mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-300";

  // Clear-all control + editable bag list, shown in the left column on
  // phones/tablets and inside the order summary on desktop.
  const clearAction = clearConfirm ? (
    <span className="flex items-center gap-2 text-xs">
      <span className="hidden font-medium text-zinc-500 sm:inline dark:text-zinc-400">
        {tr(lang, "clearAllConfirm")}
      </span>
      <button
        type="button"
        onClick={() => {
          clear();
          setClearConfirm(false);
        }}
        className="font-semibold text-red-600 hover:underline dark:text-red-400"
      >
        {tr(lang, "remove")}
      </button>
      <button
        type="button"
        onClick={() => setClearConfirm(false)}
        className="font-medium text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
      >
        {tr(lang, "cancel")}
      </button>
    </span>
  ) : (
    <button
      type="button"
      onClick={() => setClearConfirm(true)}
      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 transition-colors hover:text-red-600 dark:hover:text-red-400"
    >
      <Trash2 className="size-3.5" />
      {tr(lang, "clearAll")}
    </button>
  );
  const bagList = (
    <>
      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {items.map((item) => {
          const img = fileUrl(item.image);
          const name = pick(lang, item.nameEn, item.nameKm);
          const left = stockOf(item.variantId);
          return (
            <li key={item.variantId} className="py-4 first:pt-0 last:pb-0">
              <div className="flex gap-3">
                <Link
                  href={`/products/${item.slug}`}
                  className="size-20 shrink-0 overflow-hidden rounded-2xl bg-zinc-100 ring-1 ring-zinc-200/70 dark:bg-zinc-800 dark:ring-zinc-700"
                >
                  {img && (
                    <SafeImg
                      src={img}
                      alt={name}
                      className="size-full object-cover transition-transform hover:scale-105"
                    />
                  )}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start gap-2">
                    <Link
                      href={`/products/${item.slug}`}
                      className="line-clamp-2 flex-1 text-sm font-semibold leading-snug text-zinc-900 transition-colors hover:text-(--brand) dark:text-zinc-100"
                    >
                      {name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      aria-label={tr(lang, "remove")}
                      title={tr(lang, "remove")}
                      className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {(item.variantLabel ||
                    (left <= LOW_STOCK_AT && left >= item.quantity)) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {item.variantLabel && (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {item.colorHex && (
                            <span
                              className="size-2.5 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                              style={{ backgroundColor: item.colorHex }}
                            />
                          )}
                          {cleanVariantLabel(item.variantLabel)}
                        </span>
                      )}
                      {left <= LOW_STOCK_AT && left >= item.quantity && (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                          <span className="size-1.5 rounded-full bg-amber-500" />
                          {tr(lang, "stockLowNote").replace(
                            "{n}",
                            String(left),
                          )}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                    <div className="min-w-0">
                      <p className="text-base font-extrabold leading-tight text-zinc-900 dark:text-zinc-100">
                        {formatPrice(item.unitPrice * item.quantity)}
                      </p>
                      {item.quantity > 1 && (
                        <p className="text-[11px] text-zinc-400">
                          {formatPrice(item.unitPrice)} × {item.quantity}
                        </p>
                      )}
                    </div>
                    <QuantityInput
                      value={item.quantity}
                      max={left}
                      onChange={(q) => updateQty(item.variantId, q)}
                      lang={lang}
                      size="sm"
                      removable
                    />
                  </div>
                </div>
              </div>
              {left < item.quantity ? (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-red-50 px-3 py-2 dark:bg-red-500/10">
                  <span className="text-xs font-medium text-red-600 dark:text-red-400">
                    {left <= 0
                      ? tr(lang, "stockSoldOutLine")
                      : tr(lang, "stockOnlyLeft").replace("{n}", String(left))}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.variantId, left)}
                    className="shrink-0 text-xs font-semibold text-red-600 underline-offset-2 hover:underline dark:text-red-400"
                  >
                    {left <= 0
                      ? tr(lang, "remove")
                      : tr(lang, "stockChangeTo").replace("{n}", String(left))}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Link
        href="/products"
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-500 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
      >
        <Plus className="size-4" />
        {tr(lang, "continueShopping")}
      </Link>
    </>
  );

  // Progress for the step badges + the desktop stepper.
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);
  const regionDone = Boolean(region);
  const methodDone = Boolean(methodId) && (!isPickup || Boolean(branchId));
  const infoDone =
    Boolean(name.trim()) &&
    Boolean(phone.trim()) &&
    (!needsAddress || Boolean(address.trim()));
  const payDone = Boolean(selectedPay);
  const steps = [
    { label: tr(lang, "coStepPay"), done: payDone },
    { label: tr(lang, "coStepDelivery"), done: regionDone && methodDone },
    { label: tr(lang, "coStepDetails"), done: infoDone },
  ];
  const currentStep = steps.findIndex((st) => !st.done);

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 pb-28 pt-0 md:pt-8 lg:pb-12">
        {/* App-style header bar: back (left) · title (centre) · clear-all
                (right). Sticks to the top on mobile so it stays in view. */}
        <div className="relative mb-6 flex items-center justify-between gap-2 max-md:sticky max-md:top-0 max-md:z-30 max-md:-mx-4 max-md:border-b max-md:border-zinc-200/60 max-md:bg-white/85 max-md:px-4 max-md:pb-3 max-md:pt-[calc(env(safe-area-inset-top)+0.85rem)] max-md:backdrop-blur-lg dark:max-md:border-zinc-800/60 dark:max-md:bg-zinc-950/85">
          <BackLink lang={lang} fallbackHref="/products" />
          {/* Dead-centre title, like a native app bar */}
          <h1 className="pointer-events-none absolute left-1/2 max-w-[46%] -translate-x-1/2 truncate text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100 block md:hidden">
            {tr(lang, "checkout")}
          </h1>
          {/* Language + theme — mobile only (desktop uses the store header) */}
          <div className="flex items-center gap-1.5 md:hidden">
            <LanguageToggle lang={lang} />
            <ThemeToggle />
          </div>
        </div>

        {/* Desktop heading + progress stepper */}
        <div className="mb-2 hidden items-end justify-between gap-6 md:flex">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              <Lock className="size-3" />
              {tr(lang, "coSecure")}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
              {tr(lang, "checkout")}
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {tr(lang, "coSubtitle")}
            </p>
          </div>
          <ol className="hidden shrink-0 items-center gap-1.5 lg:flex">
            {steps.map((st, i) => {
              const active = i === currentStep;
              return (
                <li key={st.label} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                      st.done
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : active
                          ? "bg-(--brand) text-white shadow-md shadow-(--brand)/25"
                          : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 items-center justify-center rounded-full text-[10px]",
                        st.done
                          ? "bg-emerald-500 text-white"
                          : active
                            ? "bg-white/25"
                            : "bg-zinc-300/60 dark:bg-zinc-700",
                      )}
                    >
                      {st.done ? (
                        <Check className="size-2.5" strokeWidth={3.5} />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {st.label}
                  </span>
                  {i < steps.length - 1 && (
                    <span
                      className={cn(
                        "h-px w-5",
                        st.done
                          ? "bg-emerald-300 dark:bg-emerald-500/40"
                          : "bg-zinc-200 dark:bg-zinc-700",
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <form
          id="checkoutForm"
          onSubmit={(e) => e.preventDefault()}
          className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
        >
          <div className="min-w-0 space-y-6">
            {/* Bag — phones/tablets only; on desktop it lives in the summary */}
            <div className="lg:hidden">
              <Section
                icon={<ShoppingBag className="size-4" />}
                title={tr(lang, "yourOrder")}
                description={`${itemCount} ${tr(lang, "coItems")}`}
                action={clearAction}
              >
                {bagList}
              </Section>
            </div>

            {/* 1 — Payment (first), on every screen size. */}
            <Section
              id="co-payment"
              step={1}
              title={tr(lang, "payment")}
              description={tr(lang, "coPayHint")}
              done={payDone}
            >
              {payMethodsUI}
            </Section>

            {/* 2 — Delivery: region (where) + method (how) */}
            <Section
              id="co-delivery"
              step={2}
              title={tr(lang, "coDelivery")}
              description={tr(lang, "coDeliveryHint")}
              done={regionDone && methodDone}
            >
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {tr(lang, "coShipTo")}
              </p>
              <div
                role="radiogroup"
                aria-label={tr(lang, "shippingRegion")}
                className={cn(
                  "grid gap-2 rounded-2xl bg-zinc-100/80 p-1.5 dark:bg-zinc-800/60",
                  // Side by side only while each name fits; stacks on narrow phones.
                  "grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))]",
                )}
              >
                {regions.map((r) => {
                  const icon = fileUrl(r.iconUrl);
                  const active = region === r.id;
                  const opts = methods.filter(
                    (m) => m.enabled && m.regionId === r.id,
                  );
                  const minFee = opts.length
                    ? Math.min(...opts.map((m) => m.fee))
                    : null;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRegion(r.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all",
                        active
                          ? "bg-white shadow-sm ring-1 ring-(--brand)/40 dark:bg-zinc-900"
                          : "hover:bg-white/60 dark:hover:bg-zinc-900/40",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg transition-colors",
                          active
                            ? "bg-(--brand)/10 text-(--brand)"
                            : "bg-white text-zinc-400 dark:bg-zinc-800",
                        )}
                      >
                        {icon ? (
                          <SafeImg
                            src={icon}
                            alt=""
                            className="size-full object-cover"
                          />
                        ) : (
                          <MapPin className="size-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block truncate text-sm font-semibold",
                            active
                              ? "text-zinc-900 dark:text-zinc-100"
                              : "text-zinc-600 dark:text-zinc-300",
                          )}
                        >
                          {pick(lang, r.nameEn, r.nameKm)}
                        </span>
                        {minFee !== null && (
                          <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                            {minFee <= 0
                              ? tr(lang, "coFreeDelivery")
                              : `${tr(lang, "coFrom")} ${formatPrice(minFee)}`}
                            {` · ${opts.length} ${tr(lang, "coOptions")}`}
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                          active
                            ? "border-(--brand)"
                            : "border-zinc-300 dark:border-zinc-600",
                        )}
                      >
                        {active && (
                          <span className="size-1.5 rounded-full bg-(--brand)" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {tr(lang, "coHowReceive")}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {available.map((m) => (
                  <MethodCard
                    key={m.id}
                    method={m}
                    lang={lang}
                    active={methodId === m.id}
                    onSelect={() => setMethodId(m.id)}
                  />
                ))}
                {available.length === 0 && (
                  <p className="rounded-xl bg-zinc-50 px-4 py-3 text-sm text-zinc-500 sm:col-span-2 dark:bg-zinc-900/60">
                    {tr(lang, "noMethodsForRegion")}
                  </p>
                )}
              </div>

              {isPickup && (
                <div className="mt-4">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {tr(lang, "pickupBranch")}
                  </label>
                  <Popover open={branchOpen} onOpenChange={setBranchOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        role="combobox"
                        aria-expanded={branchOpen}
                        className={cn(
                          inputClass,
                          "flex items-center justify-between gap-2 text-left",
                        )}
                      >
                        <span
                          className={cn(
                            "truncate",
                            !selectedBranch &&
                              "text-zinc-400 dark:text-zinc-500",
                          )}
                        >
                          {selectedBranch
                            ? pick(
                                lang,
                                selectedBranch.branchNameEn,
                                selectedBranch.branchNameKm,
                              )
                            : tr(lang, "selectBranch")}
                        </span>
                        <ChevronsUpDown className="size-4 shrink-0 text-zinc-400" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      className="w-(--radix-popover-trigger-width) p-0"
                    >
                      <Command>
                        <CommandInput placeholder={tr(lang, "searchBranch")} />
                        <CommandList>
                          <CommandEmpty>
                            {tr(lang, "noBranchFound")}
                          </CommandEmpty>
                          <CommandGroup>
                            {branches.map((b) => {
                              const name = pick(
                                lang,
                                b.branchNameEn,
                                b.branchNameKm,
                              );
                              return (
                                <CommandItem
                                  key={b.id}
                                  value={`${name} ${b.streetAddress}`}
                                  onSelect={() => {
                                    setBranchId(b.id);
                                    setBranchOpen(false);
                                  }}
                                  className="gap-2"
                                >
                                  <Check
                                    className={cn(
                                      "size-4 shrink-0 text-(--brand)",
                                      branchId === b.id
                                        ? "opacity-100"
                                        : "opacity-0",
                                    )}
                                  />
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                      {name}
                                    </span>
                                    <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                                      {b.streetAddress}
                                    </span>
                                  </span>
                                </CommandItem>
                              );
                            })}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </Section>

            {/* 3 — Customer info / address */}
            <Section
              id="co-info"
              step={3}
              title={tr(lang, "yourInfo")}
              description={tr(lang, "coInfoHint")}
              done={infoDone}
            >
              {user && needsAddress ? (
                <div className="space-y-2">
                  {addresses.map((a) => (
                    <div
                      key={a.id}
                      className={`flex items-start gap-2 rounded-xl border p-3 transition-colors ${
                        selectedAddressId === a.id
                          ? "border-(--brand) bg-(--brand)/5"
                          : "border-zinc-200 dark:border-zinc-700"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => applyAddress(a)}
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <MapPin className="mt-0.5 size-4 shrink-0 text-(--brand)" />
                        <span className="min-w-0 text-sm">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {a.label ? `${a.label} · ` : ""}
                            {a.recipientName} · {a.recipientPhone}
                          </span>
                          <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                            {[a.streetAddress, a.landmark]
                              .filter(Boolean)
                              .join(" — ")}
                          </span>
                        </span>
                      </button>
                      <div className="flex shrink-0 gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setAddressModal({
                              editing: a,
                            })
                          }
                          aria-label={tr(lang, "edit")}
                          className="rounded-lg p-1.5 text-zinc-400 hover:text-(--brand)"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAddress(a.id)}
                          aria-label={tr(lang, "delete")}
                          className="rounded-lg p-1.5 text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAddressModal({ editing: null })}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 p-2.5 text-sm font-medium text-zinc-500 transition-colors hover:border-(--brand) hover:text-(--brand) dark:border-zinc-600"
                  >
                    <Plus className="size-4" />
                    {tr(lang, "addAddress")}
                  </button>
                  {addresses.length === 0 && (
                    <p className="text-center text-xs text-zinc-400">
                      {tr(lang, "noAddressYet")}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelClass}>
                        {tr(lang, "fullName")}
                      </label>
                      <input
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setError("");
                        }}
                        onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                        autoComplete="name"
                        aria-invalid={!!showFieldError("name")}
                        className={cn(
                          inputClass,
                          showFieldError("name") && errorRing,
                        )}
                      />
                      <FieldError message={showFieldError("name")} />
                    </div>
                    <div>
                      <label className={labelClass}>{tr(lang, "phone")}</label>
                      <input
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          setError("");
                        }}
                        onBlur={() =>
                          setTouched((t) => ({ ...t, phone: true }))
                        }
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="012 345 678"
                        aria-invalid={!!showFieldError("phone")}
                        className={cn(
                          inputClass,
                          showFieldError("phone") && errorRing,
                        )}
                      />
                      <FieldError message={showFieldError("phone")} />
                    </div>
                  </div>

                  {needsAddress && (
                    <div>
                      <label className={labelClass}>
                        {tr(lang, "deliveryAddress")}
                      </label>
                      <textarea
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          setError("");
                        }}
                        onBlur={() =>
                          setTouched((t) => ({ ...t, address: true }))
                        }
                        rows={2}
                        autoComplete="street-address"
                        placeholder={tr(lang, "addressPlaceholder")}
                        aria-invalid={!!showFieldError("address")}
                        className={cn(
                          inputClass,
                          "h-auto py-2.5",
                          showFieldError("address") && errorRing,
                        )}
                      />
                      <FieldError message={showFieldError("address")} />
                      <button
                        type="button"
                        onClick={() => setShowMap((v) => !v)}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-(--brand)"
                      >
                        <MapPin className="size-3.5" />
                        {lat != null
                          ? tr(lang, "pinSet")
                          : tr(lang, "pinOnMap")}
                      </button>
                      {showMap && (
                        <div className="mt-2 space-y-2.5">
                          <MapPicker
                            key={mapKey}
                            latitude={lat}
                            longitude={lng}
                            onChange={(la, ln, addr) => {
                              setLat(la);
                              setLng(ln);
                              if (addr) setAddress(addr);
                            }}
                            currentLocationText={tr(lang, "useMyLocation")}
                            searchPlaceholder={tr(lang, "searchPlace")}
                            approxText={tr(lang, "mapApprox")}
                            title={tr(lang, "mapTitle")}
                            addressText={address}
                            expandHint={tr(lang, "openFullMap")}
                            confirmText={tr(lang, "confirmLocation")}
                          />
                          <div>
                            <p className="mb-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                              {tr(lang, "mapsPasteLabel")}
                            </p>
                            <MapsLinkInput
                              lang={lang}
                              onResolved={(la, ln) => {
                                setLat(la);
                                setLng(ln);
                                setMapKey((k) => k + 1);
                                // Fill the address only if none was typed yet.
                                if (!address.trim()) {
                                  void reverseGeocode(la, ln).then((r) => {
                                    if (r?.address) setAddress(r.address);
                                  });
                                }
                              }}
                            />
                          </div>
                        </div>
                      )}
                      {lat != null && lng != null && (
                        <div className="mt-2.5">
                          <PlaceCard
                            lang={lang}
                            lat={lat}
                            lng={lng}
                            address={address}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 border-t border-dashed border-zinc-200 pt-4 dark:border-zinc-800">
                <label className={labelClass}>{tr(lang, "orderNote")}</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={tr(lang, "notePlaceholder")}
                  className={inputClass}
                />
              </div>

              {/* Guest: keep these details on this device for next time */}
              {!user && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={rememberDetails}
                      onChange={(e) => setRememberDetails(e.target.checked)}
                      className="size-4 shrink-0 accent-(--brand)"
                    />
                    {tr(lang, "rememberDetails")}
                  </label>
                  {usedSavedDetails && (
                    <button
                      type="button"
                      onClick={forgetSavedDetails}
                      className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      {tr(lang, "clearSavedDetails")}
                    </button>
                  )}
                </div>
              )}
            </Section>
          </div>

          {/* Summary */}
          <div className="min-w-0 lg:sticky lg:top-24 lg:h-fit">
            <div className="overflow-hidden rounded-3xl border border-zinc-200/70 bg-white shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/20">
              <div className="h-1 bg-gradient-to-r from-(--brand)/60 via-(--brand) to-(--brand)/60" />
              <div className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {tr(lang, "orderSummary")}
                    <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 align-middle text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      {itemCount} {tr(lang, "coItems")}
                    </span>
                  </h2>
                  <div className="hidden lg:block">{clearAction}</div>
                </div>
                {/* Editable bag — desktop only (phones see it at the top) */}
                <div className="mt-4 hidden max-h-[19rem] overflow-y-auto pr-1 lg:block">
                  {bagList}
                </div>
                {/* Voucher / promo code */}
                <div className="mt-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {tr(lang, "coPromo")}
                  </p>
                  {appliedCode ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                      <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                        <Check className="size-4 shrink-0" />
                        <span className="font-mono">{appliedCode}</span>
                        {voucherName && (
                          <span className="truncate text-emerald-600/80 dark:text-emerald-300/70">
                            · {voucherName}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={removeVoucher}
                        className="shrink-0 text-xs font-medium text-emerald-700 underline dark:text-emerald-300"
                      >
                        {tr(lang, "remove")}
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <div className="relative min-w-0 flex-1">
                        <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
                        <input
                          value={voucherInput}
                          onChange={(e) => setVoucherInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (voucherInput.trim()) applyVoucher();
                            }
                          }}
                          placeholder={tr(lang, "promoCode")}
                          className="h-11 w-full rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 pl-9 pr-3 font-mono text-sm uppercase tracking-wide outline-none transition-all placeholder:font-sans placeholder:normal-case placeholder:tracking-normal focus:border-solid focus:border-(--brand) focus:bg-white focus:ring-4 focus:ring-(--brand)/10 dark:border-zinc-700 dark:bg-zinc-800/40 dark:focus:bg-zinc-900"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={applyVoucher}
                        disabled={voucherLoading || !voucherInput.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
                      >
                        {voucherLoading && (
                          <Loader2 className="size-3.5 animate-spin" />
                        )}
                        {tr(lang, "apply")}
                      </button>
                    </div>
                  )}
                  {voucherAuto && discount > 0 && !appliedCode && (
                    <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <Tag className="size-3" />
                      {voucherName ?? tr(lang, "promoAuto")}
                    </p>
                  )}
                  {voucherMsg && (
                    <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                      {voucherMsg}
                    </p>
                  )}
                </div>

                <div className="mt-5 space-y-2.5 border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {tr(lang, "subtotal")}
                    </span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {formatPrice(subtotal)}
                    </span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {voucherAppliesTo === "delivery"
                          ? tr(lang, "deliveryDiscount")
                          : tr(lang, "discount")}
                      </span>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        −{formatPrice(discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {tr(lang, "deliveryFee")}
                    </span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {fee > 0 ? (
                        formatPrice(fee)
                      ) : (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {tr(lang, "free")}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between rounded-2xl bg-zinc-50 px-4 py-3 dark:bg-zinc-800/50">
                  <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                    {tr(lang, "total")}
                  </span>
                  <span className="text-2xl font-extrabold tracking-tight text-(--brand)">
                    {formatPrice(grandTotal)}
                  </span>
                </div>

                {error && (
                  <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-600 dark:bg-red-500/10 dark:text-red-400">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    {error}
                  </p>
                )}

                {hasStockIssue && !error && (
                  <p className="mt-3 hidden text-center text-xs font-medium text-red-600 lg:block dark:text-red-400">
                    {tr(lang, "stockChangedBody")}
                  </p>
                )}

                {/* Desktop CTA — payment is inline above, so place the
                            order directly (mobile uses the sheet via the dock). */}
                <button
                  type="button"
                  onClick={handlePay}
                  disabled={submitting || hasStockIssue}
                  className="group mt-5 hidden w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-(--brand) px-5 py-4 text-sm font-bold text-white shadow-lg shadow-(--brand)/30 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-(--brand)/35 active:translate-y-0 active:scale-[0.99] disabled:translate-y-0 disabled:opacity-60 lg:flex"
                >
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Lock className="size-4" />
                  )}
                  {submitting ? (
                    tr(lang, "placingOrder")
                  ) : (
                    <>
                      {tr(lang, "placeOrder")}
                      <span className="opacity-60">·</span>
                      {formatPrice(grandTotal)}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </div>
              {/* Trust row */}
              <div className="grid grid-cols-3 border-t border-zinc-100 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-800/30">
                {[
                  { icon: ShieldCheck, key: "coTrustSecure" },
                  { icon: Truck, key: "coTrustFast" },
                  { icon: Headphones, key: "coTrustSupport" },
                ].map(({ icon: Icon, key }) => (
                  <span
                    key={key}
                    className="flex flex-col items-center gap-1 px-2 py-3 text-center text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                  >
                    <Icon className="size-4 text-(--brand)" />
                    {tr(lang, key)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </form>

        {/* Mobile app-style floating dock — portaled to <body> so the page
                transition transform can't break its fixed position. */}
        {mounted &&
          createPortal(
            <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2 lg:hidden">
              <div className="mx-auto max-w-2xl">
                {error && (
                  <div className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-semibold text-red-600 shadow-sm dark:bg-red-950/70 dark:text-red-400">
                    {error}
                  </div>
                )}
                <div className="flex items-center gap-3 rounded-[1.4rem] border border-zinc-200/70 bg-white/95 p-2 pl-4 shadow-[0_10px_40px_-8px_rgba(0,0,0,0.25)] backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/95">
                  <div className="min-w-0 shrink-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {tr(lang, "total")}
                    </p>
                    <p className="text-lg font-extrabold leading-tight tracking-tight text-zinc-900 dark:text-zinc-100">
                      {formatPrice(grandTotal)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePay}
                    disabled={submitting || hasStockIssue}
                    className="ml-auto flex items-center gap-2 rounded-2xl bg-(--brand) px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-(--brand)/35 transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] hover:shadow-md active:scale-95 disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShoppingBag className="size-4" strokeWidth={2.5} />
                    )}
                    {submitting
                      ? tr(lang, "placingOrder")
                      : tr(lang, "placeOrder")}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}

        <ReviewSheet
          lang={lang}
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          onEdit={(section) => {
            setReviewOpen(false);
            // Let the sheet close before scrolling the page.
            window.setTimeout(() => scrollToSection(section), 250);
          }}
          onConfirm={() => {
            setReviewOpen(false);
            void placeOrder();
          }}
          submitting={submitting}
          name={name.trim()}
          phone={phone.trim()}
          deliveryName={
            pick(lang, method?.nameEn ?? "", method?.nameKm ?? "") || methodId
          }
          regionName={(() => {
            const r = regions.find((x) => x.id === region);
            return r ? pick(lang, r.nameEn, r.nameKm) : "";
          })()}
          address={needsAddress ? address.trim() : undefined}
          pickupBranch={
            isPickup && selectedBranch
              ? pick(
                  lang,
                  selectedBranch.branchNameEn,
                  selectedBranch.branchNameKm,
                )
              : undefined
          }
          lat={needsAddress ? lat : null}
          lng={needsAddress ? lng : null}
          note={note.trim() || undefined}
          paymentName={selectedPay?.title ?? ""}
          items={items.map((i) => ({
            image: i.image,
            name: pick(lang, i.nameEn, i.nameKm),
            qty: i.quantity,
          }))}
          subtotal={subtotal}
          fee={fee}
          discount={discount}
          total={grandTotal}
        />

        {addressModal && (
          <AddressForm
            lang={lang}
            defaultName={user?.fullName ?? ""}
            defaultPhone={user?.phoneNumber ?? ""}
            initial={addressModal.editing ?? undefined}
            onClose={() => setAddressModal(null)}
            onSaved={(saved) => {
              setAddressModal(null);
              void loadAddresses(saved.id);
            }}
          />
        )}

        {/* ABA E-Commerce renders its own hosted checkout modal (JS bridge).
                We only show a small, non-blocking waiting pill. */}
        {abaPay?.mode === "ecommerce" && (
          <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
            <div className="flex items-center gap-3 rounded-full border border-zinc-200 bg-white/95 px-4 py-2 text-sm shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/95">
              <Loader2 className="size-4 animate-spin text-[#015f7a]" />
              <span className="text-zinc-600 dark:text-zinc-300">
                {tr(lang, "abaWaiting")}
              </span>
              <button
                type="button"
                onClick={() => setAbaPay(null)}
                className="text-xs font-medium text-zinc-400 underline-offset-2 hover:text-zinc-600 hover:underline dark:hover:text-zinc-300"
              >
                {tr(lang, "cancel")}
              </button>
            </div>
          </div>
        )}

        {/* ABA KHQR — locked modal: only closable via Cancel → confirm. */}
        {abaPay?.mode === "qr" && (
          <ResponsiveModal
            open
            onOpenChange={() => {}}
            dismissible={false}
            title="ABA KHQR"
            className="sm:max-w-sm"
          >
            {/* KHQR payment step (confirmation is a separate modal on top) */}
            <div className="w-full">
              {khqrExpired ? (
                /* Expired — the QR can no longer be scanned. */
                <div className="flex flex-col items-center px-6 pb-2 pt-8 text-center">
                  <div className="flex size-16 items-center justify-center rounded-full bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400">
                    <TimerOff className="size-8" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-zinc-900 dark:text-zinc-100">
                    {tr(lang, "khqrExpiredTitle")}
                  </h3>
                  <p className="mt-1.5 max-w-68 text-sm text-zinc-500 dark:text-zinc-400">
                    {tr(lang, "khqrExpiredBody")}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center px-6 pt-5 text-center">
                  {/* Merchant name */}
                  <h2 className="max-w-full truncate text-xl font-bold text-zinc-900 dark:text-zinc-100">
                    {abaPay.merchantName || "ABA KHQR"}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    {tr(lang, "scanHere")}
                  </p>

                  {/* QR with scanner corner-brackets */}
                  <div className="relative mt-5 p-4">
                    <span className="absolute left-0 top-0 size-8 rounded-tl-xl border-l-[3px] border-t-[3px] border-[#1fc3c3]" />
                    <span className="absolute right-0 top-0 size-8 rounded-tr-xl border-r-[3px] border-t-[3px] border-[#1fc3c3]" />
                    <span className="absolute bottom-0 left-0 size-8 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#1fc3c3]" />
                    <span className="absolute bottom-0 right-0 size-8 rounded-br-xl border-b-[3px] border-r-[3px] border-[#1fc3c3]" />
                    <SafeImg
                      src={abaPay.qrImage}
                      alt="KHQR"
                      className="size-52 object-contain"
                    />
                  </div>

                  {/* Amount — large */}
                  <p className="mt-6 flex items-start justify-center text-zinc-900 dark:text-zinc-100">
                    <span className="mt-1.5 text-2xl font-bold">
                      {abaPay.currency === "KHR" ? "៛" : "$"}
                    </span>
                    <span className="text-5xl font-bold tracking-tight">
                      {abaPay.amount || grandTotal.toFixed(2)}
                    </span>
                  </p>

                  {/* Expiration countdown */}
                  <div className="mt-2 flex items-center gap-1.5 text-sm font-medium text-zinc-400">
                    <Clock className="size-4" />
                    <span className="tabular-nums">
                      {Math.floor(khqrLeft / 60)}:
                      {String(khqrLeft % 60).padStart(2, "0")}
                    </span>
                  </div>

                  {/* Waiting indicator */}
                  <div className="mt-4 flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                    <span className="relative flex size-2">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                    </span>
                    {tr(lang, "abaWaiting")}
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">
                    {tr(lang, "stockHeldNote")}
                  </p>
                </div>
              )}

              <div className="px-6 pb-6 pt-4">
                {khqrExpired ? (
                  /* Expired: no confirm needed — just close & retry. */
                  <button
                    type="button"
                    onClick={() => setAbaPay(null)}
                    className="w-full rounded-xl bg-[#015f7a] py-2.5 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,#015f7a,black_12%)] hover:shadow-md active:scale-[0.98]"
                  >
                    {tr(lang, "khqrMakeAnother")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCancelConfirm(true)}
                    className="w-full rounded-xl border border-zinc-200 py-2.5 text-sm font-semibold text-zinc-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-red-500/30 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  >
                    {tr(lang, "khqrCancelBtn")}
                  </button>
                )}
              </div>
            </div>
          </ResponsiveModal>
        )}

        {/* Cancel confirmation — a sheet stacked ABOVE the KHQR sheet.
                Kept mounted so it animates in AND out. */}
        {abaPay?.mode === "qr" && (
          <ResponsiveModal
            open={cancelConfirm}
            onOpenChange={(o) => !o && setCancelConfirm(false)}
            title={tr(lang, "khqrCancelTitle")}
            className="sm:max-w-sm"
          >
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                <AlertTriangle className="size-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {tr(lang, "khqrCancelTitle")}
              </h3>
              <p className="mt-1.5 max-w-[16rem] text-sm text-zinc-500 dark:text-zinc-400">
                {tr(lang, "khqrCancelBody")}
              </p>
              <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelConfirm(false)}
                  className="rounded-xl bg-[#015f7a] py-2.5 text-sm font-semibold text-white transition-[background-color,box-shadow,transform] hover:bg-[color-mix(in_oklab,#015f7a,black_12%)] hover:shadow-md active:scale-[0.98]"
                >
                  {tr(lang, "khqrKeepPaying")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCancelConfirm(false);
                    releaseHold(abaPay.orderId);
                    setAbaPay(null);
                  }}
                  className="rounded-xl border border-red-200 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  {tr(lang, "khqrConfirmCancel")}
                </button>
              </div>
            </div>
          </ResponsiveModal>
        )}
      </div>
    </div>
  );
}
