import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ChatMessage } from '../types/messaging';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000/api';
const SOCKET_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '').replace(/\/$/, '');

interface UseMessagingSocketOptions {
  accessToken?: string | null;
  guestToken?: string | null;
  activeConversationId?: string | null;
  onMessageNew?: (payload: { conversationId: string; message: ChatMessage }) => void;
  onInboxUpdate?: (payload: { conversationId: string; message: ChatMessage }) => void;
  onConversationRead?: (payload: {
    conversationId: string;
    participantId: string;
    readAt: string;
  }) => void;
}

export function useMessagingSocket({
  accessToken,
  guestToken,
  activeConversationId,
  onMessageNew,
  onInboxUpdate,
  onConversationRead,
}: UseMessagingSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const callbacksRef = useRef({ onMessageNew, onInboxUpdate, onConversationRead });

  useEffect(() => {
    callbacksRef.current = { onMessageNew, onInboxUpdate, onConversationRead };
  }, [onMessageNew, onInboxUpdate, onConversationRead]);

  useEffect(() => {
    if (!accessToken && !guestToken) {
      return;
    }

    const socket = io(`${SOCKET_ORIGIN}/messaging`, {
      auth: accessToken ? { token: accessToken } : { guestToken },
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('message:new', (payload: { conversationId: string; message: ChatMessage }) => {
      callbacksRef.current.onMessageNew?.(payload);
    });

    socket.on('inbox:update', (payload: { conversationId: string; message: ChatMessage }) => {
      callbacksRef.current.onInboxUpdate?.(payload);
    });

    socket.on(
      'conversation:read',
      (payload: { conversationId: string; participantId: string; readAt: string }) => {
        callbacksRef.current.onConversationRead?.(payload);
      },
    );

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, guestToken]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !activeConversationId) return;

    socket.emit('conversation:join', { conversationId: activeConversationId });

    return () => {
      socket.emit('conversation:leave', { conversationId: activeConversationId });
    };
  }, [activeConversationId]);
}
