import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, type ImgHTMLAttributes, type AnchorHTMLAttributes, type ReactNode } from 'react';
import type { AccountProfile, Product, Order } from '@/lib/types';

const mocks = vi.hoisted(() => ({ api: vi.fn(), browse: vi.fn(), quantity: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), clear: vi.fn() }));
const product: Product = { _id: 'a'.repeat(24), slug: 'studio-headphones', name: 'Studio headphones', nameAr: 'سماعات', brand: 'Orbit', category: 'electronics', subcategory: 'Headphones', featured: true, department: 'unisex', price: 1250, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e', description: '', descriptionAr: '', active: true, variants: [{ size: 'ONE', stock: 2 }] };
const profile: AccountProfile = { userId: 'b'.repeat(24), name: 'Test Customer', email: 'customer@example.test', role: 'customer', emailVerifiedAt: '2026-01-01', addresses: [{ id: 'c5e58f3c-0774-4fd7-b780-415cc5f249fe', label: 'Home', customerName: 'Recipient Name', phone: '01012345678', city: 'Nasr City', governorate: 'Cairo', address: '10 Test Street, apartment 2' }], defaultAddressId: 'c5e58f3c-0774-4fd7-b780-415cc5f249fe' };
const orders: Order[] = [1,2].map(i => ({ _id: String(i).repeat(24), createdAt: '2026-01-01', status: 'confirmed', paymentStatus: 'pending', paymentMethod: 'cash_on_delivery', isTest: true, subtotal: 1250, shippingFee: 90, total: 1340, items: [{ productId: product._id, name: product.name, size: 'ONE', quantity: 1, unitPrice: 1250 }], shippingAddress: profile.addresses[0] }));

vi.mock('next/navigation', () => { const router = { push: mocks.push, replace: mocks.replace, refresh: mocks.refresh }; return { useRouter: () => router }; });
vi.mock('next/image', () => ({ default: ({ fill, priority, ...props }: ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; priority?: boolean }) => { void fill; void priority; return createElement('img', props); } }));
vi.mock('next/link', () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement('a', props) }));
vi.mock('@/lib/api', async importOriginal => { const actual = await importOriginal<typeof import('@/lib/api')>(); return { ...actual, api: mocks.api }; });
vi.mock('@/lib/catalog-client', () => ({ browseCatalog: mocks.browse }));
vi.mock('@/components/shop-shell', () => ({ ShopShell: ({ children, title }: { children: ReactNode; title: string }) => <main><h1>{title}</h1>{children}</main> }));
vi.mock('@/components/store-provider', () => ({ useStore: () => ({ cart: [{ product, size: 'ONE', quantity: 1 }], favorites: [product._id], ready: true, locale: 'en', setLocale: vi.fn(), quantity: mocks.quantity, clear: mocks.clear, toggleFavorite: vi.fn() }) }));

import { MarketHeader } from '@/components/navigation-header';
import { QuickCart } from '@/components/quick-cart';
import { AccountDashboard } from '@/components/account-dashboard';
import Checkout from '@/app/checkout/page';
import StripeResult from '@/app/checkout/stripe/page';

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  vi.clearAllMocks();
  mocks.browse.mockResolvedValue([product]);
  mocks.api.mockImplementation(async (path: string) => {
    if (path === 'products') return [product];
    if (path === 'account' || path === 'auth/me') return profile;
    if (path === 'orders/mine') return orders;
    if (path === 'orders/options') return { mode: 'portfolio', available: true, paymentMethods: ['cash_on_delivery', 'success', 'declined'] };
    return profile;
  });
});

describe('Navigation and shopping interactions', () => {
  it('offers hosted Stripe checkout when enabled', async () => {
    const original = mocks.api.getMockImplementation()!;
    mocks.api.mockImplementation(async (path: string) => path === 'orders/options'
      ? { mode: 'stripe_test', available: true, paymentMethods: ['cash_on_delivery', 'stripe_card'] } : original(path));
    render(<Checkout/>);
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText('Payment option'), 'stripe_card');
    expect(screen.getByRole('button', { name: /Continue to Stripe/ })).toBeVisible();
    expect(screen.getByText(/You will continue to Stripe Sandbox/)).toBeVisible();
  });
  it('uses server-confirmed payment status before clearing the bag', async () => {
    window.history.replaceState({}, '', `/checkout/stripe?order=${'a'.repeat(24)}`);
    mocks.api.mockResolvedValue({ ...orders[0], paymentStatus: 'succeeded' });
    render(<StripeResult/>);
    expect(await screen.findByText('Your test payment succeeded.')).toBeVisible();
    expect(mocks.clear).toHaveBeenCalledTimes(1);
  });
  it('keeps the bag after payment cancellation', async () => {
    window.history.replaceState({}, '', `/checkout/stripe?order=${'a'.repeat(24)}&cancelled=1`);
    mocks.api.mockResolvedValue({ ...orders[0], status: 'payment_failed', paymentStatus: 'declined' });
    render(<StripeResult/>);
    expect(await screen.findByText('Payment cancelled or session expired.')).toBeVisible();
    expect(mocks.clear).not.toHaveBeenCalled();
    expect(mocks.api).toHaveBeenCalledWith(`payments/stripe/orders/${'a'.repeat(24)}/cancel`, { method: 'POST' });
  });
  it('opens a contextual account panel and groups subcategories under their parent', async () => {
    const user = userEvent.setup(); render(<MarketHeader/>);
    await user.click(screen.getByRole('button', { name: 'My account' }));
    expect(await screen.findByText(profile.email)).toBeVisible();
    expect(screen.getByRole('link', { name: 'My addresses' })).toHaveAttribute('href', '/account?tab=addresses');
    expect(screen.queryByRole('link', { name: 'Subcategories' })).not.toBeInTheDocument();
    await user.click(screen.getByText('Electronics', { selector: 'summary' }));
    expect(await screen.findByRole('link', { name: 'Headphones' })).toHaveAttribute('href', '/products?category=electronics&subcategory=Headphones');
    await user.keyboard('{Escape}');
    expect(screen.queryByText(profile.email)).not.toBeInTheDocument();
  });
  it('supports searching and selecting a suggested product with the keyboard', async () => {
    const user = userEvent.setup(); render(<MarketHeader/>);
    await user.type(screen.getByRole('combobox'), 'studio');
    expect(await screen.findByRole('option')).toHaveTextContent('Studio headphones');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(mocks.push).toHaveBeenCalledWith('/products/studio-headphones');
  });
  it('shows current prices and supports changing quantities and removing quick-cart items', async () => {
    const user = userEvent.setup(); const close = vi.fn(); render(<QuickCart onClose={close}/>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(mocks.quantity).toHaveBeenCalledWith(product._id, 'ONE', 2);
    await user.click(screen.getByRole('button', { name: 'Remove Studio headphones' }));
    expect(mocks.quantity).toHaveBeenCalledWith(product._id, 'ONE', 0);
    await user.click(screen.getByRole('button', { name: 'Close bag' }));
    expect(close).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Review bag/ })).toHaveAttribute('href', '/checkout');
  });
});

describe('Account and saved-address flows', () => {
  it('shows a dashboard with only the latest order instead of dumping the whole history', async () => {
    render(<AccountDashboard tab="overview"/>);
    expect(await screen.findByText('Welcome back, Test.')).toBeVisible();
    expect(screen.getByText(/#11111111/)).toBeInTheDocument();
    expect(screen.queryByText(/#22222222/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Address book' })).toHaveAttribute('href', '/account?tab=addresses');
  });
  it('creates an address through the authenticated account API', async () => {
    const user = userEvent.setup(); render(<AccountDashboard tab="addresses"/>);
    await user.click(await screen.findByRole('button', { name: 'Add address' }));
    await user.type(screen.getByLabelText('Address label'), 'Office');
    await user.type(screen.getByLabelText('Phone number'), '01012345678');
    await user.type(screen.getByLabelText('Governorate'), 'Cairo');
    await user.type(screen.getByLabelText('City'), 'Maadi');
    await user.type(screen.getByLabelText('Street, building and apartment'), '20 Test Street, floor 3');
    await user.click(screen.getByRole('button', { name: 'Save address' }));
    await waitFor(() => expect(mocks.api).toHaveBeenCalledWith('account/addresses', expect.objectContaining({ method: 'POST' })));
    expect(await screen.findByRole('status')).toHaveTextContent('Your changes are saved.');
  });
  it('prevents mismatched password confirmation before any password request', async () => {
    const user = userEvent.setup(); render(<AccountDashboard tab="security"/>);
    await user.type(await screen.findByLabelText('Current password'), 'old-password-123');
    await user.type(screen.getByLabelText('New password'), 'new-password-123');
    await user.type(screen.getByLabelText('Confirm new password'), 'different-password-123');
    expect(screen.getByLabelText('Current password')).toHaveValue('old-password-123');
    expect(screen.getByLabelText('New password')).toHaveValue('new-password-123');
    expect(screen.getByLabelText('Confirm new password')).toHaveValue('different-password-123');
    expect(screen.getByLabelText('Current password').closest('form')!.checkValidity()).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('New passwords do not match.');
    expect(mocks.api.mock.calls.some(([path]) => path === 'account/password')).toBe(false);
  });
  it('loads the default saved address into checkout and allows a different address', async () => {
    const user = userEvent.setup(); render(<Checkout/>);
    const picker = await screen.findByLabelText(/Use a saved address/);
    expect(picker).toHaveValue(profile.defaultAddressId);
    expect(screen.getByLabelText('Full name')).toHaveValue('Recipient Name');
    expect(screen.getByLabelText('City')).toHaveValue('Nasr City');
    await user.selectOptions(picker, '');
    expect(screen.getByLabelText('City')).toHaveValue('');
    expect(screen.getByLabelText('Full name')).toHaveValue('Test Customer');
    expect(within(screen.getByLabelText('Payment option')).getByRole('option', { name: /Visa/ })).toBeInTheDocument();
  });
});
