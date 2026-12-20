import { useState, useEffect, useCallback } from 'react';
import type { NotificationItem } from '../types';
import notificationApi from '../api/notificationApi';
import { mapNotification } from '../api/mappers/notificationMapper';

/**
 * Hook quản lý danh sách thông báo, toast realtime và luồng SSE của người dùng.
 */
export function useNotificationStream(userId: string | undefined, isAuthenticated: boolean) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [activeNotificationToast, setActiveNotificationToast] = useState<NotificationItem | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!localStorage.getItem('access_token')) {
      setNotifications([]);
      return;
    }
    setNotificationsError(null);
    try {
      const page = await notificationApi.getNotifications();
      setNotifications(page.items);
    } catch (err: any) {
      setNotificationsError(err?.message || 'Không tải được thông báo.');
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications, isAuthenticated]);

  // Tự động đóng toast thông báo sau 6 giây
  useEffect(() => {
    if (!activeNotificationToast) return;
    const timer = setTimeout(() => {
      setActiveNotificationToast(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [activeNotificationToast]);

  // Luồng SSE realtime cho thông báo
  useEffect(() => {
    if (!userId) return;
    const eventSource = new EventSource(notificationApi.getSseUrl(userId));

    const handleNewNotification = (event: MessageEvent) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!data?.title) return;
        const newNotif = mapNotification({
          ...data,
          id: data.id ?? `sse_${Date.now()}`,
          content: data.content ?? data.message,
          createdAt: data.createdAt ?? new Date().toISOString(),
        });
        setNotifications(prev => [newNotif, ...prev.filter(item => item.id !== newNotif.id)]);
        setActiveNotificationToast(newNotif);
      } catch {
        // Bỏ qua nếu payload SSE không phải JSON hợp lệ
      }
    };

    eventSource.onmessage = handleNewNotification;
    eventSource.addEventListener('NEW_NOTIFICATION', handleNewNotification);
    eventSource.onerror = () => {
      console.warn('Luồng thông báo realtime gián đoạn, đang thử kết nối lại...');
    };

    return () => {
      eventSource.removeEventListener('NEW_NOTIFICATION', handleNewNotification);
      eventSource.close();
    };
  }, [userId]);

  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications(prev => prev.map(item => ({ ...item, isRead: true })));
    } catch (err: any) {
      setNotificationsError(err?.message || 'Không đánh dấu được đã đọc.');
    }
  }, []);

  const handleMarkAsRead = useCallback(async (notificationId: string) => {
    try {
      await notificationApi.markAsRead(notificationId);
      setNotifications(prev =>
        prev.map(item => (item.id === notificationId ? { ...item, isRead: true } : item)),
      );
    } catch (err) {
      console.warn('Không đánh dấu đã đọc được:', err);
    }
  }, []);

  const pushNotificationToast = useCallback((toast: NotificationItem) => {
    setNotifications(prev => [toast, ...prev]);
    setActiveNotificationToast(toast);
  }, []);

  return {
    notifications,
    notificationsError,
    activeNotificationToast,
    setActiveNotificationToast,
    loadNotifications,
    handleMarkAllAsRead,
    handleMarkAsRead,
    pushNotificationToast,
  };
}
