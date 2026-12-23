import { CheckCircle2, Flag, MessageSquare, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MessagingInbox } from '../../../components/messaging/MessagingInbox';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { messagingApi } from '../../../services/messagingApi';
import type { MessageReportItem, MessageReportStatus } from '../../../types/messaging';

export function AdminMessagesPage() {
  const { accessToken } = useAuth();
  const [tab, setTab] = useState<'inquiries' | 'reports'>('inquiries');
  const [reports, setReports] = useState<MessageReportItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<MessageReportStatus | ''>('OPEN');
  const [loadingReports, setLoadingReports] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    if (!accessToken) return;
    setLoadingReports(true);
    setError(null);
    try {
      const list = await messagingApi.listAdminReports(
        accessToken,
        statusFilter || undefined,
      );
      setReports(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load reports.');
    } finally {
      setLoadingReports(false);
    }
  }, [accessToken, statusFilter]);

  useEffect(() => {
    if (tab === 'reports') {
      void fetchReports();
    }
  }, [tab, fetchReports]);

  if (!accessToken) return null;

  const handleReview = async (
    reportId: string,
    status: 'REVIEWED' | 'DISMISSED',
  ) => {
    setError(null);
    setNotice(null);
    try {
      await messagingApi.reviewAdminReport(accessToken, reportId, { status });
      setNotice(`Report marked as ${status}.`);
      await fetchReports();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update report.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#ebdfe5] pb-3">
        <button
          type="button"
          onClick={() => setTab('inquiries')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'inquiries'
              ? 'bg-[#49152d] text-white'
              : 'bg-white text-[#5e4450] border border-[#e0cfd7] hover:bg-[#f7f2f4]'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          TRENDY Product Inquiries
        </button>
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
            tab === 'reports'
              ? 'bg-[#49152d] text-white'
              : 'bg-white text-[#5e4450] border border-[#e0cfd7] hover:bg-[#f7f2f4]'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          Reported Conversations
        </button>
      </div>

      {tab === 'inquiries' ? (
        <MessagingInbox
          mode="admin"
          accessToken={accessToken}
          title="TRENDY Official Inbox"
          subtitle="Respond to customer and visitor inquiries about TRENDY-owned products."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#1f1218]">
                Message Moderation Reports
              </h1>
              <p className="mt-1 text-xs text-[#705561]">
                Review flagged messages or conversations reported by buyers and sellers.
              </p>
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as MessageReportStatus | '')
              }
              className="rounded-md border border-[#e0cfd7] bg-white px-3 py-1.5 text-xs text-[#1f1218]"
            >
              <option value="OPEN">Open</option>
              <option value="REVIEWED">Reviewed</option>
              <option value="DISMISSED">Dismissed</option>
              <option value="">All Reports</option>
            </select>
          </div>

          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              {notice}
            </div>
          )}

          <div className="space-y-3">
            {loadingReports ? (
              <div className="rounded-lg border border-[#ebdfe5] bg-white p-8 text-center text-xs text-[#705561]">
                Loading reports...
              </div>
            ) : reports.length === 0 ? (
              <div className="rounded-lg border border-[#ebdfe5] bg-white p-8 text-center text-xs text-[#705561]">
                No reports match this filter.
              </div>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-lg border border-[#ebdfe5] bg-white p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex rounded-full bg-[#fdf2f6] px-2.5 py-0.5 text-[10px] font-bold text-[#b52e65]">
                        {rep.status}
                      </span>
                      <h3 className="mt-1.5 text-sm font-bold text-[#1f1218]">
                        {rep.reason}
                      </h3>
                      {rep.details && (
                        <p className="mt-1 text-[#5e4450]">{rep.details}</p>
                      )}
                      {rep.conversation.marketplaceContext && (
                        <p className="mt-1.5 text-[11px] text-[#705561]">
                          Store: {rep.conversation.marketplaceContext.seller.storeName}
                          {rep.conversation.marketplaceContext.product
                            ? ` • Product: ${rep.conversation.marketplaceContext.product.name}`
                            : ''}
                        </p>
                      )}
                      {rep.message && (
                        <div className="mt-2 rounded border border-[#f1e7ec] bg-[#fcf9fa] p-2.5 text-[11px] text-[#3f2a34]">
                          Flagged message: &ldquo;{rep.message.body}&rdquo;
                        </div>
                      )}
                    </div>

                    {rep.status === 'OPEN' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleReview(rep.id, 'REVIEWED')}
                          className="inline-flex items-center gap-1 rounded bg-[#49152d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#350e20]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Reviewed
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReview(rep.id, 'DISMISSED')}
                          className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-3 py-1.5 text-[11px] font-semibold text-[#5e4450] hover:bg-[#f7f2f4]"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
