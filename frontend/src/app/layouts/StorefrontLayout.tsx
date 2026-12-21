import type { ReactNode } from 'react';
import { Footer } from '../../components/storefront/Footer';
import { Navbar } from '../../components/storefront/Navbar';

interface StorefrontLayoutProps {
  children: ReactNode;
  cartCount: number;
}

export function StorefrontLayout({ children, cartCount }: StorefrontLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Navbar cartCount={cartCount} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
