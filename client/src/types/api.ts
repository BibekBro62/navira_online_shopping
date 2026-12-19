/**
 * API contract types mirroring the Express/Mongoose layer.
 * ALL money values are integer PAISA (149900 = NPR 1,499.00) — use
 * formatNPR() from utils/format for display, never divide ad-hoc.
 */

export type Role = 'customer' | 'admin' | 'superadmin';

export interface Address {
  _id?: string;
  label?: string;
  fullName: string;
  phone: string;
  email?: string;
  province: string;
  district: string;
  municipality: string;
  landmark?: string;
  addressLine: string;
  postalCode?: string;
  isDefault?: boolean;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  isBlocked: boolean;
  addresses: Address[];
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductImage {
  publicId: string;
  url: string;
  alt: string;
  isPrimary: boolean;
  position: number;
}

export interface ProductVariant {
  _id?: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
  isActive: boolean;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  fabricComposition: string;
  careInstructions: string;
  category: string;
  gender: string;
  price: number;
  compareAtPrice: number | null;
  variants: ProductVariant[];
  images: ProductImage[];
  tags: string[];
  isFeatured: boolean;
  isActive: boolean;
  ratingsAverage: number;
  ratingsCount: number;
  soldCount: number;
  totalStock: number;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface Review {
  _id: string;
  product: string;
  user: { _id: string; name: string };
  order: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  isVisible: boolean;
  helpfulCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemInput {
  productId: string;
  sku: string;
  quantity: number;
}

export interface PricedCartItem {
  product: string;
  variantSku: string;
  productName: string;
  imageUrl: string;
  size: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  availableStock?: number;
}

export interface CartPreview {
  items: PricedCartItem[];
  subtotal: number;
  discountAmount: number;
  coupon: { code: string; discountType: string; discountValue: number } | null;
  deliveryFee: number | null;
  isInsideKathmanduValley: boolean | null;
  freeShippingApplied: boolean;
  totalAmount: number;
  currency: string;
}

export interface CouponValidation {
  code: string;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  expiresAt: string;
  subtotal: number;
  discountAmount: number;
}

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'ESEWA' | 'COD';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface OrderItem {
  product: string;
  variantSku: string;
  productName: string;
  imageUrl: string;
  size: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  note: string;
  changedAt: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  user: string | { _id: string; name: string; email: string; phone?: string };
  items: OrderItem[];
  shippingAddress: Omit<Address, 'label' | 'isDefault'>;
  customerNote: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  currency: string;
  coupon?: string | null;
  couponCode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionUuid?: string;
  esewaTransactionId?: string;
  esewaGatewayStatus?: string;
  paidAt?: string | null;
  status: OrderStatus;
  courierName: string;
  trackingNumber: string;
  estimatedDeliveryAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason: string;
  statusHistory: OrderHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CheckoutRequest {
  items: CartItemInput[];
  paymentMethod: PaymentMethod;
  couponCode?: string;
  customerNote?: string;
  addressId?: string;
  shippingAddress?: Omit<Address, '_id' | 'isDefault'>;
}

export interface PaymentPayload {
  amount: string;
  transaction_uuid: string;
  product_code: string;
  signed_field_names: string;
  signature: string;
  gatewayUrl: string;
}

export interface CheckoutResponse {
  order: Order;
  payment: PaymentPayload | null;
}

export interface PaymentStatusResult {
  order: Order;
  alreadyProcessed: boolean;
  paymentComplete: boolean;
  pendingVerification?: boolean;
}
