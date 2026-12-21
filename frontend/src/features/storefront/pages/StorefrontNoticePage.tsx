import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface StorefrontNoticePageProps {
  title: string;
  description: string;
}

export function StorefrontNoticePage({ title, description }: StorefrontNoticePageProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
      <p className="text-xs font-semibold tracking-[0.2em] text-[var(--brand-magenta)] uppercase">
        TRENDY Storefront
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{description}</p>
      <div className="mt-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Homepage
        </Link>
      </div>
    </div>
  );
}
