import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

interface RoomMapEntry {
  id: string;
  roomNumber: string;
  floor: string | null;
  status: string;
  roomType: string;
  guestName: string | null;
  checkOutDate: string | null;
}

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OCCUPIED: 'bg-blue-50 text-blue-700 border-blue-200',
  RESERVED: 'bg-amber-50 text-amber-700 border-amber-200',
  DIRTY: 'bg-orange-50 text-orange-700 border-orange-200',
  CLEANING: 'bg-orange-50 text-orange-700 border-orange-200',
  CLEAN: 'bg-teal-50 text-teal-700 border-teal-200',
  INSPECTED: 'bg-teal-50 text-teal-700 border-teal-200',
  OUT_OF_SERVICE: 'bg-slate-100 text-slate-500 border-slate-200',
  OUT_OF_ORDER: 'bg-red-50 text-red-700 border-red-200',
  MAINTENANCE: 'bg-red-50 text-red-700 border-red-200',
};

export function RoomMapPage() {
  const { activeProperty } = useAuth();

  const { data: rooms, isLoading } = useQuery({
    queryKey: ['room-map', activeProperty?.id],
    queryFn: async () => {
      const res = await api.get<RoomMapEntry[]>(`/properties/${activeProperty!.id}/rooms/map`);
      return res.data;
    },
    enabled: !!activeProperty,
  });

  if (!activeProperty) return null;
  if (isLoading) return <div className="text-sm text-slate-500">Loading room map…</div>;

  return (
    <div>
      <h1 className="text-lg font-semibold text-slate-900 mb-4">Room Map</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {rooms?.map((room) => (
          <div
            key={room.id}
            className={`rounded-lg border p-3 text-sm ${STATUS_STYLES[room.status] ?? 'bg-white border-slate-200'}`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold">{room.roomNumber}</span>
              <span className="text-[10px] uppercase tracking-wide font-medium">
                {room.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="text-xs opacity-80">{room.roomType}</div>
            {room.guestName && (
              <div className="mt-2 text-xs opacity-90">
                <div className="font-medium">{room.guestName}</div>
                {room.checkOutDate && (
                  <div>Out: {new Date(room.checkOutDate).toLocaleDateString()}</div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
