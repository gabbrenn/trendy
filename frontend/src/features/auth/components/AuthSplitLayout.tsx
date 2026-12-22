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
        backgroundImage: "url('/images/Burgundy%20Bedroom%20Elegance.png')",
        backgroundSize: 'cover',
        backgroundPosition: '25% center',
      }}
    >
      {/* Restrained dark burgundy/black overlay for readability while preserving the photograph */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#100A0D]/75 via-[#2B0A1A]/30 to-[#100A0D]/55" />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:py-16">
        {/* Left editorial brand trust column on desktop */}
        <div className="hidden max-w-md text-[#F3E9ED] lg:block">
          <p className="font-heading text-[32px] leading-tight font-bold tracking-[0.14em] text-white">
            TRENDY
          </p>
          <p className="font-heading mt-2 text-[22px] leading-snug font-medium text-white">
            Feel good. <span className="text-[#D84B84]">Have fun.</span>
          </p>
          <div className="mt-4 h-0.5 w-12 bg-[#B52E65]" />
          <p className="mt-4 text-base leading-relaxed text-[#E3CED8]">
            Premium adult products. Discreet. Secure. Always.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-sm leading-snug text-[#E3CED8]">
            <div className="flex flex-col gap-2">
              <ShieldCheck className="h-5 w-5 text-[#D84B84]" />
              <span>Your Privacy, Our Priority</span>
            </div>
            <div className="flex flex-col gap-2">
              <Truck className="h-5 w-5 text-[#D84B84]" />
              <span>Discreet Delivery</span>
            </div>
            <div className="flex flex-col gap-2">
              <Headphones className="h-5 w-5 text-[#D84B84]" />
              <span>Dedicated Support</span>
            </div>
          </div>
        </div>

        {/* Right authentication card */}
        <div
          className="w-full max-w-[460px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-6 backdrop-blur-md sm:p-9 lg:ml-auto"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="mb-7 text-center sm:text-left">
            <h1 className="text-[30px] leading-tight font-bold tracking-tight text-[var(--text-primary)] sm:text-[34px]">
              {title}
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>
          </div>

          {children}
        </div>
      </div>
    </section>
  );
}
