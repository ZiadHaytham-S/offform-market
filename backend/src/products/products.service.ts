import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import { Product, ProductDocument } from './product.schema.js';
import { CATEGORY_INFO } from './catalog.js';

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly products: Model<ProductDocument>,
  ) {}

  list(department?: string) {
    const filter: Record<string, unknown> = { active: true };
    if (department === 'men' || department === 'women')
      filter.department = department;
    return this.products.find(filter).sort({ createdAt: -1 }).lean().exec();
  }

  async taxonomy() {
    const products = await this.products
      .find({ active: true })
      .select('category subcategory brand image')
      .lean()
      .exec();
    return {
      categories: CATEGORY_INFO.map((category) => ({
        ...category,
        count: products.filter(
          (product) => (product.category || 'fashion') === category.slug,
        ).length,
      })),
      brands: [
        ...new Set(products.map((product) => product.brand || 'OFFFORM')),
      ]
        .sort()
        .map((name) => ({
          name,
          image:
            products.find((product) => (product.brand || 'OFFFORM') === name)
              ?.image || null,
          count: products.filter(
            (product) => (product.brand || 'OFFFORM') === name,
          ).length,
        })),
      subcategories: [
        ...new Set(
          products.map(
            (product) =>
              `${product.category || 'fashion'}|${product.subcategory || 'Essentials'}`,
          ),
        ),
      ].map((key) => {
        const [category, name] = key.split('|');
        return {
          category,
          name,
          image:
            products.find(
              (product) =>
                (product.category || 'fashion') === category &&
                (product.subcategory || 'Essentials') === name,
            )?.image || null,
          count: products.filter(
            (product) =>
              (product.category || 'fashion') === category &&
              (product.subcategory || 'Essentials') === name,
          ).length,
        };
      }),
    };
  }

  async getBySlug(slug: string) {
    const product = await this.products
      .findOne({ slug, active: true })
      .lean()
      .exec();
    if (!product) throw new NotFoundException('Product not found.');
    return product;
  }

  listForAdmin() {
    return this.products.find().sort({ updatedAt: -1 }).lean().exec();
  }

  create(input: CreateProductDto) {
    return this.products.create({
      ...input,
      slug: input.slug.trim().toLowerCase(),
    });
  }

  async update(id: string, input: UpdateProductDto) {
    const product = await this.products
      .findByIdAndUpdate(id, input, {
        returnDocument: 'after',
        runValidators: true,
      })
      .exec();
    if (!product) throw new NotFoundException('Product not found.');
    return product;
  }

  async archive(id: string) {
    const product = await this.products
      .findByIdAndUpdate(id, { active: false }, { returnDocument: 'after' })
      .exec();
    if (!product) throw new NotFoundException('Product not found.');
    return { id: product._id.toString(), archived: true };
  }
}
