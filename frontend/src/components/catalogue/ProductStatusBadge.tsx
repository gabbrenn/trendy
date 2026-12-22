import type { ProductStatus } from '../../types/catalogue';

const STATUS_CONFIG: Record<
  ProductStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Draft',
    className: 'bg-[#f4eef1] text-[#5e4450] border-[#e4d5dc]',
  },
  PENDING_REVIEW: {
    label: 'Pending Review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  PUBLISHED: {
    label: 'Published',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  REJECTED: {
    label: 'Rejected',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  SUSPENDED: {
    label: 'Suspended',
    className: 'bg-red-100 text-red-900 border-red-300',
  },
  ARCHIVED: {
    label: 'Archived',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.DRAFT;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
