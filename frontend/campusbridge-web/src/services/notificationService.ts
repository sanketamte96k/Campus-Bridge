import apiClient from './apiClient';
import type { AppNotification } from '../types';

interface UnreadCountResponse {
  unreadCount: number;
}

export async function getNotifications(): Promise<AppNotification[]> {
  const res = await apiClient.get<AppNotification[]>('/api/notifications');
  return res.data;
}

export async function getUnreadNotificationCount(): Promise<number> {
  const res = await apiClient.get<UnreadCountResponse>(
    '/api/notifications/unread-count'
  );
  return res.data.unreadCount ?? 0;
}

export async function markNotificationRead(
  notificationId: string
): Promise<AppNotification> {
  const res = await apiClient.patch<AppNotification>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`
  );
  return res.data;
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiClient.patch('/api/notifications/read-all');
}
