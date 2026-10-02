import 'dotenv/config';
import 'reflect-metadata';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ProductSchema } from './products/product.schema.js';
import { UserSchema } from './auth/user.schema.js';
import { starterCatalog } from './products/starter-catalog.js';

const starterProducts = [
  {
    name: 'Sculpted knit top',
    nameAr: 'توب سكالبشرد',
    slug: 'sculpted-knit-top',
    department: 'women',
    price: 1890,
    image:
      'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=900&q=85',
    description: 'A soft, close-fit knit for everyday layering.',
    descriptionAr: 'قطعة تريكو ناعمة بطبقات سهلة للاستخدام اليومي.',
    variants: [
      { size: 'S', stock: 8 },
      { size: 'M', stock: 12 },
      { size: 'L', stock: 7 },
    ],
    active: true,
  },
  {
    name: 'Everyday overshirt',
    nameAr: 'قميص أوفرشيرت يومي',
    slug: 'everyday-overshirt',
    department: 'men',
    price: 2650,
    image:
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85',
    description: 'A relaxed overshirt with useful, considered pockets.',
    descriptionAr: 'أوفرشيرت عملي بقصة مريحة وجيوب مدروسة.',
    variants: [
      { size: 'M', stock: 9 },
      { size: 'L', stock: 10 },
      { size: 'XL', stock: 6 },
    ],
    active: true,
  },
  {
    name: 'Soft structure trouser',
    nameAr: 'بنطلون سوفت ستراكشر',
    slug: 'soft-structure-trouser',
    department: 'women',
    price: 2290,
    image:
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85',
    description: 'A clean, easy drape with room to move.',
    descriptionAr: 'قصة مريحة وانسيابية تديكي مساحة للحركة.',
    variants: [
      { size: 'S', stock: 5 },
      { size: 'M', stock: 11 },
      { size: 'L', stock: 8 },
    ],
    active: true,
  },
  {
    name: 'Boxy cotton tee',
    nameAr: 'تيشيرت بوكس فيت',
    slug: 'boxy-cotton-tee',
    department: 'men',
    price: 1250,
    image:
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85',
    description: 'Midweight cotton with a roomy everyday fit.',
    descriptionAr: 'قطن بوزن متوسط وقصة واسعة ومريحة.',
    variants: [
      { size: 'S', stock: 14 },
      { size: 'M', stock: 18 },
      { size: 'L', stock: 12 },
      { size: 'XL', stock: 7 },
    ],
    active: true,
  },
];

async function seed() {
  const uri = process.env.MONGODB_URI;
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!uri || !adminEmail || !adminPassword) {
    throw new Error(
      'Set MONGODB_URI, ADMIN_EMAIL, and ADMIN_PASSWORD in backend/.env before seeding.',
    );
  }
  if (adminPassword.length < 12)
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.');

  const connection = await mongoose.createConnection(uri).asPromise();
  try {
    const ProductModel = connection.model('Product', ProductSchema);
    const UserModel = connection.model('User', UserSchema);
    for (const product of [...starterProducts, ...starterCatalog]) {
      await ProductModel.updateOne(
        { slug: product.slug },
        { $setOnInsert: product },
        { upsert: true },
      );
    }
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const result = await UserModel.updateOne(
      { email: adminEmail },
      {
        $setOnInsert: {
          name: 'OFFFORM Admin',
          email: adminEmail,
          passwordHash,
          role: 'admin',
          emailVerifiedAt: new Date(),
        },
      },
      { upsert: true },
    );
    console.log(
      `Ensured ${starterProducts.length + starterCatalog.length} catalogue products. Admin ${result.upsertedCount ? 'created' : 'already exists'}.`,
    );
  } finally {
    await connection.close();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
