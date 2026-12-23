import { Paperclip } from 'lucide-react';
import { useEffect, useState } from 'react';
import { resolveApiAssetUrl } from '../../services/api';
import type { MessageAttachmentItem } from '../../types/messaging';

interface AttachmentImageProps {
  attachment: MessageAttachmentItem;
  accessToken?: string | null;
  guestToken?: string | null;
}

export function AttachmentImage({
  attachment,
  accessToken,
  guestToken,
}: AttachmentImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const resolved = resolveApiAssetUrl(attachment.url);
    if (!resolved) return;

    let active = true;
    let createdUrl: string | null = null;

    const urlWithGuest =
      !accessToken && guestToken
        ? `${resolved}${resolved.includes('?') ? '&' : '?'}guestToken=${encodeURIComponent(guestToken)}`
        : resolved;

    fetch(urlWithGuest, {
      credentials: 'include',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load attachment');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [attachment.url, accessToken, guestToken]);

  if (failed) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-white/20 px-2.5 py-1 text-[11px] opacity-80">
        <Paperclip className="h-3 w-3" />
        {attachment.originalName ?? 'Attachment unavailable'}
      </span>
    );
  }

  if (!objectUrl) {
    return (
      <div className="h-32 w-44 animate-pulse rounded-lg bg-black/10" />
    );
  }

  return (
    <a href={objectUrl} target="_blank" rel="noreferrer" className="block">
      <img
        src={objectUrl}
        alt={attachment.originalName ?? 'Message attachment'}
        className="max-h-48 max-w-full rounded-lg border border-black/10 object-cover"
      />
    </a>
  );
}
