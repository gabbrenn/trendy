import { Headphones, ShieldCheck, Truck } from 'lucide-react';
import type { ReactNode } from 'react';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthSplitLayout({ title, subtitle, children }: AuthSplitLayoutProps) {
  return (
    <section
      className="relative flex min-h-[calc(100vh-112px)] w-full items-center bg-[#100A0D]"
      style={{
        backgroundImage: "url('/images/trendy-auth-background.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Subtle dark overlay for readability without altering image colours */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#100A0D]/75 via-[#100A0D]/45 to-[#100A0D]/60" />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:py-14">
        {/* Left editorial brand trust column on desktop */}
        <div className="hidden max-w-md text-[#F3E9ED] lg:block">
          <p className="text-3xl font-bold tracking-[0.14em] text-white">TRENDY</p>
          <p className="mt-2 text-lg font-medium text-white">
            Feel good. <span className="text-[#D84B84]">Have fun.</span>
          </p>
          <div className="mt-4 h-0.5 w-12 bg-[#B52E65]" />
          <p className="mt-4 text-sm leading-relaxed text-[#E3CED8]">
            Premium adult products. Discreet. Secure. Always.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs text-[#E3CED8]">
            <div className="flex flex-col gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#D84B84]" />
              <span>Your Privacy, Our Priority</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <Truck className="h-4 w-4 text-[#D84B84]" />
              <span>Discreet Delivery</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <Headphones className="h-4 w-4 text-[#D84B84]" />
              <span>Dedicated Support</span>
            </div>
          </div>
        </div>

        {/* Right authentication card */}
        <div
          className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-6 backdrop-blur-md sm:p-8 lg:ml-auto"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-6 text-center sm:text-left">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>

          {children}
        </div>
      </div>
    </section>
  );
}
