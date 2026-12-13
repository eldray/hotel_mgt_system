import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from '../hooks/useAuth';

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const { activeProperty } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: notifications } = useQuery({
    queryKey: ['notifications', activeProperty?.id],
    queryFn: async () => (await api.get<Notification[]>(`/properties/${activeProperty!.id}/notifications`)).data,
    enabled: !!activeProperty,
    refetchInterval: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/properties/${activeProperty!.id}/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', activeProperty?.id] }),
  });

  if (!activeProperty) return null;
  const unreadCount = notifications?.filter((n) => !n.isRead).length ?? 0;

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 text-slate-500 hover:text-slate-700">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] rounded-full h-4 w-4 flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto">
          <div className="px-4 py-2 border-b border-slate-100 text-sm font-medium text-slate-700">Notifications</div>
          {!notifications?.length && <p className="text-sm text-slate-400 px-4 py-6 text-center">Nothing yet.</p>}
          {notifications?.map((n) => (
            <button
              key={n.id}
              onClick={() => !n.isRead && markReadMutation.mutate(n.id)}
              className={`block w-full text-left px-4 py-2.5 border-b border-slate-50 last:border-0 hover:bg-slate-50 ${n.isRead ? 'opacity-60' : ''}`}
            >
              <div className="text-sm font-medium text-slate-800">{n.title}</div>
              <div className="text-xs text-slate-500">{n.message}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
