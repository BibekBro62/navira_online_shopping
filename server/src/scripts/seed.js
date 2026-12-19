import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import Order from '../models/Order.model.js';
import Product from '../models/Product.model.js';
import Review from '../models/Review.model.js';
import User from '../models/User.model.js';

/**
 * One-command database seed: `npm run seed` (from server/)
 *
 * Creates (idempotently):
 *   1. A superadmin for the admin dashboard login.
 *   2. A demo customer for storefront testing.
 *   3. Demo catalog products — only when the products collection is empty.
 *
 * Credentials come from SEED_SUPERADMIN_* env vars when set to real values;
 * otherwise the well-known local defaults below are used (they are printed
 * at the end — change them before any non-local deployment).
 */

const DEFAULT_ADMIN_EMAIL = 'admin@aurelle.com';
const DEFAULT_ADMIN_PASSWORD = 'Admin@123';
const DEMO_CUSTOMER = {
  name: 'Demo Customer',
  email: 'customer@aurelle.com',
  phone: '9812345678',
  password: 'Customer@123',
};

function resolveAdminCredentials() {
  const envEmail = env.SEED_SUPERADMIN_EMAIL?.trim().toLowerCase();
  const email =
    envEmail && envEmail !== 'superadmin@example.com' ? envEmail : DEFAULT_ADMIN_EMAIL;
  const envPassword = env.SEED_SUPERADMIN_PASSWORD || '';
  const usingDefaultPassword = !envPassword || envPassword.startsWith('change-me');
  return {
    name: env.SEED_SUPERADMIN_NAME?.trim() || 'Store Superadmin',
    email,
    password: usingDefaultPassword ? DEFAULT_ADMIN_PASSWORD : envPassword,
    usingDefaultPassword,
  };
}

const unsplash = (id) => `https://images.unsplash.com/${id}?q=80&w=1000&auto=format&fit=crop`;
const img = (id, primary = false, position = 0) => ({
  publicId: `seed/${position}-${id}`,
  url: unsplash(id),
  alt: '',
  isPrimary: primary,
  position,
});

const DEMO_PRODUCTS = [
  {
    name: 'Oxford Cotton Shirt',
    description: 'A breathable oxford weave shirt for formal and smart-casual wear, cut with a clean tailored silhouette.',
    fabricComposition: '100% cotton',
    careInstructions: 'Machine wash cold with like colours. Hang dry in shade.',
    brand: 'Navira',
    category: 'Shirts',
    gender: 'men',
    price: 149900,
    compareAtPrice: 199900,
    isFeatured: true,
    images: [img('photo-1521572163474-6864f9cf17ab', true, 0), img('photo-1576566588028-4147f3842f27', false, 1)],
    variants: [
      { sku: 'SHIRT-M-BLK', size: 'M', colorName: 'Black', colorHex: '#111111', stock: 10 },
      { sku: 'SHIRT-L-BLK', size: 'L', colorName: 'Black', colorHex: '#111111', stock: 3 },
    ],
    tags: ['oxford', 'office'],
  },
  {
    name: 'Linen Resort Shirt',
    description: 'An airy resort shirt in washed linen — made for Kathmandu springs and coastal trips alike.',
    fabricComposition: '100% linen',
    careInstructions: 'Gentle machine wash. Dry flat to keep the weave relaxed.',
    brand: 'Navira',
    category: 'Shirts',
    gender: 'men',
    price: 99900,
    compareAtPrice: null,
    isFeatured: true,
    images: [img('photo-1596755094514-f87e34085b2c', true, 0)],
    variants: [{ sku: 'LINEN-M-WHT', size: 'M', colorName: 'White', colorHex: '#FFFFFF', stock: 8 }],
    tags: ['linen', 'summer'],
  },
  {
    name: 'Wool Overcoat',
    description: 'A tailored wool overcoat for winter layering, with a structured shoulder and deep pockets.',
    fabricComposition: '80% wool, 20% polyester',
    careInstructions: 'Dry clean only.',
    brand: 'Navira',
    category: 'Jackets & Outerwear',
    gender: 'men',
    price: 600000,
    compareAtPrice: null,
    isFeatured: true,
    images: [img('photo-1551028719-00167b16eac5', true, 0)],
    variants: [{ sku: 'COAT-M-NAV', size: 'M', colorName: 'Navy', colorHex: '#000080', stock: 5 }],
    tags: ['winter'],
  },
  {
    name: 'Floral Summer Dress',
    description: 'A flowing midi dress in a vivid floral print, cinched with a statement belt.',
    fabricComposition: '100% viscose',
    careInstructions: 'Gentle hand wash cold.',
    brand: 'Navira',
    category: 'Dresses',
    gender: 'women',
    price: 189900,
    compareAtPrice: 240000,
    images: [img('photo-1572804013309-59a88b7e92f1', true, 0)],
    variants: [
      { sku: 'DRESS-S-ROS', size: 'S', colorName: 'Rose', colorHex: '#E11D63', stock: 6 },
      { sku: 'DRESS-M-ROS', size: 'M', colorName: 'Rose', colorHex: '#E11D63', stock: 4 },
    ],
    tags: ['floral', 'summer'],
  },
  {
    name: 'Slim Stretch Jeans',
    description: 'Slim tapered jeans with just enough stretch to move all day without losing shape.',
    fabricComposition: '98% cotton, 2% elastane',
    careInstructions: 'Wash inside-out cold. Hang dry.',
    brand: 'Navira',
    category: 'Trousers & Jeans',
    gender: 'women',
    price: 129900,
    compareAtPrice: null,
    images: [img('photo-1542272604-787c3835535d', true, 0)],
    variants: [{ sku: 'JEAN-M-IND', size: 'M', colorName: 'Indigo', colorHex: '#2B3A67', stock: 12 }],
    tags: ['denim'],
  },
  {
    name: 'Cloud Knit Sweater',
    description: 'A cloud-soft knit sweater with a relaxed drape — the layer you will live in all season.',
    fabricComposition: 'Acrylic wool blend',
    careInstructions: 'Hand wash cold, dry flat.',
    brand: 'Navira',
    category: 'Knitwear & Sweaters',
    gender: 'women',
    price: 159900,
    compareAtPrice: null,
    images: [img('photo-1434389677669-e08b4cac3105', true, 0)],
    variants: [{ sku: 'KNIT-M-CRM', size: 'M', colorName: 'Cream', colorHex: '#F5EFE0', stock: 4 }],
    tags: ['knit', 'winter'],
  },
];

async function seedSuperadmin(credentials) {
  const existing = await User.findOne({ email: credentials.email });
  if (existing) {
    await User.updateOne(
      { _id: existing._id },
      { $set: { role: 'superadmin', isBlocked: false } },
    );
    console.log(`✓ Superadmin already exists (${credentials.email}) — role/unblocked re-asserted, password untouched.`);
    return;
  }
  await User.create({
    name: credentials.name,
    email: credentials.email,
    password: credentials.password,
    role: 'superadmin',
  });
  console.log(`✓ Superadmin created (${credentials.email}).`);
}

async function seedDemoCustomer() {
  const existing = await User.findOne({ email: DEMO_CUSTOMER.email });
  if (existing) {
    console.log(`✓ Demo customer already exists (${DEMO_CUSTOMER.email}).`);
    return;
  }
  await User.create({ ...DEMO_CUSTOMER, role: 'customer' });
  console.log(`✓ Demo customer created (${DEMO_CUSTOMER.email}).`);
}

async function seedDemoProducts() {
  const count = await Product.countDocuments();
  if (count > 0) {
    console.log(`✓ Catalog already has ${count} product(s) — demo products skipped.`);
    return;
  }
  await Product.create(DEMO_PRODUCTS);
  console.log(`✓ Seeded ${DEMO_PRODUCTS.length} demo products.`);
}

/**
 * A delivered demo order + review for the demo customer, so the verified
 * review system is visible and testable immediately (reviews only unlock
 * after delivery). Idempotent: skips when already present.
 */
async function seedDemoOrderAndReview() {
  const customer = await User.findOne({ email: DEMO_CUSTOMER.email });
  const shirt = await Product.findOne({ slug: 'oxford-cotton-shirt' });
  if (!customer || !shirt) {
    console.log('✓ Demo order/review skipped (customer or catalog missing).');
    return;
  }

  let order = await Order.findOne({
    user: customer._id,
    status: 'DELIVERED',
    'items.product': shirt._id,
  });
  if (!order) {
    const variant = shirt.variants.find((candidate) => candidate.sku === 'SHIRT-M-BLK') || shirt.variants[0];
    order = await Order.create({
      orderNumber: `OCS-SEED-${Date.now().toString(36).toUpperCase()}`,
      user: customer._id,
      items: [
        {
          product: shirt._id,
          variantSku: variant.sku,
          productName: shirt.name,
          imageUrl: shirt.images[0]?.url || '',
          size: variant.size,
          colorName: variant.colorName,
          colorHex: variant.colorHex,
          quantity: 1,
          unitPrice: shirt.price,
          lineTotal: shirt.price,
        },
      ],
      shippingAddress: {
        fullName: DEMO_CUSTOMER.name,
        phone: DEMO_CUSTOMER.phone,
        province: 'Bagmati',
        district: 'Kathmandu',
        municipality: 'Kathmandu Metropolitan City',
        addressLine: 'Durbar Marg 12',
      },
      subtotal: shirt.price,
      discountAmount: 0,
      deliveryFee: 10000,
      totalAmount: shirt.price + 10000,
      paymentMethod: 'COD',
      paymentStatus: 'PAID',
      paidAt: new Date(),
      status: 'DELIVERED',
      deliveredAt: new Date(),
      courierName: 'Pathao',
      trackingNumber: 'PTH-SEED-001',
      stockDeducted: true,
      stockRestored: false,
      statusHistory: [
        { status: 'PLACED', note: 'Seeded demo order' },
        { status: 'CONFIRMED' },
        { status: 'PACKED' },
        { status: 'OUT_FOR_DELIVERY', note: 'Pathao · PTH-SEED-001' },
        { status: 'DELIVERED', note: 'Cash collected on delivery' },
      ],
    });
    await Product.updateOne(
      { _id: shirt._id, 'variants.sku': variant.sku },
      { $inc: { 'variants.$.stock': -1, soldCount: 1 } },
    );
    console.log(`✓ Demo delivered order created (${order.orderNumber}) — demo customer can now review.`);
  } else {
    console.log('✓ Demo delivered order already exists.');
  }

  const existingReview = await Review.findOne({ product: shirt._id, user: customer._id });
  if (!existingReview) {
    await Review.create({
      product: shirt._id,
      user: customer._id,
      order: order._id,
      rating: 5,
      title: 'Perfect fit',
      comment: 'True to size, the cotton feels premium and it arrived in two days. Highly recommended.',
      isVerifiedPurchase: true,
    });
    await Product.findByIdAndUpdate(shirt._id, { $set: { ratingsAverage: 5, ratingsCount: 1 } });
    console.log('✓ Demo review seeded (5★ on Oxford Cotton Shirt).');
  } else {
    console.log('✓ Demo review already exists.');
  }
}

async function seed() {
  const credentials = resolveAdminCredentials();
  await connectDB();
  await seedSuperadmin(credentials);
  await seedDemoCustomer();
  await seedDemoProducts();
  await seedDemoOrderAndReview();

  console.log('\n────────────────────────────────────────────────────────');
  console.log('  LOGIN CREDENTIALS');
  console.log('────────────────────────────────────────────────────────');
  console.log(`  Admin dashboard : ${credentials.email}`);
  console.log(`                    ${credentials.password}${credentials.usingDefaultPassword ? '  (default — change after first login!)' : ''}`);
  console.log('                    → http://localhost:5173/login (then /admin)');
  console.log(`  Demo customer   : ${DEMO_CUSTOMER.email} / ${DEMO_CUSTOMER.password}`);
  console.log('────────────────────────────────────────────────────────\n');
}

seed()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('Seed failed:', error);
    await disconnectDB().catch(() => {});
    process.exit(1);
  });
