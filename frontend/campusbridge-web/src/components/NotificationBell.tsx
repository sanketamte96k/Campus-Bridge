import { Bell, Check, CheckCheck, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '../features/notifications/useNotifications';
import type { AppNotification } from '../types';

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface NotificationBellProps {
  align?: 'left' | 'right';
}

export function NotificationBell({
  align = 'left',
}: NotificationBellProps): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const {
    data: notifications = [],
    isLoading,
    refetch,
  } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleOutside = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      void refetch();
    }
  };

  const handleMarkRead = (notification: AppNotification) => {
    if (!notification.read) {
      markRead.mutate(notification.id);
    }
  };

  const handleNotificationClick = (notification: AppNotification) => {
    handleMarkRead(notification);
    setOpen(false);
    if (!user) {
      return;
    }

    if (user.role === 'STUDENT') {
      if (notification.relatedInterviewId) {
        navigate(
          `/student/interviews?highlight=${encodeURIComponent(
            notification.relatedInterviewId
          )}`
        );
      } else if (notification.relatedApplicationId) {
        navigate('/student/applications');
      } else {
        navigate('/student/interviews');
      }
      return;
    }

    if (notification.relatedInterviewId) {
      navigate(
        `/recruiter/interviews?highlight=${encodeURIComponent(
          notification.relatedInterviewId
        )}`
      );
    } else {
      navigate('/recruiter/jobs');
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative inline-flex touch-manipulation items-center justify-center rounded-md border border-line bg-white p-2 text-ink/80 transition-colors hover:bg-paper hover:text-ink focus:outline-none focus:ring-2 focus:ring-brand/30"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-4.5 items-center justify-center rounded-full bg-alert px-1 py-0.5 text-[10px] font-bold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={`absolute z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-white shadow-lg sm:w-96 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-ink">Notifications</h3>
              <p className="text-xs text-ink/60">
                {unreadCount === 0
                  ? 'All caught up'
                  : `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllRead.mutate()}
                  disabled={markAllRead.isPending}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-brand hover:bg-brand/10 disabled:opacity-50"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="rounded p-1 text-ink/60 hover:bg-paper hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {isLoading ? (
              <div className="p-4 text-center text-xs text-ink/60">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink/60">
                No notifications yet. Interview updates and decisions will appear
                here.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`px-4 py-3 text-left transition-colors ${
                    item.read ? 'bg-white' : 'bg-brand/5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      className="min-w-0 flex-1 text-left hover:opacity-85 focus:outline-none"
                    >
                      <p className="text-xs font-semibold text-ink">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink/75">
                        {item.message}
                      </p>
                      <p className="mt-1 text-[11px] text-ink/50">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </button>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(item)}
                        aria-label="Mark as read"
                        className="shrink-0 rounded p-1 text-brand hover:bg-brand/10"
                        title="Mark as read"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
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
