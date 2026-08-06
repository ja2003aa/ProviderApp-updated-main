import type { BookingStatus } from '../../types/calendar';
import { isTravelGhostBookingStatus } from '../booking/travelBookingPolicy';

export function getStatusColor(status?: BookingStatus | string) {
  switch (status) {
    case 'confirmed':
      return '#2196F3';
    case 'in_progress':
      return '#FF9800';
    case 'completed':
      return '#4CAF50';
    case 'no_show':
      return '#F44336';
    case 'cancelled_by_user':
    case 'cancelled_by_provider':
      return '#9E9E9E';
    case 'pending_travel_approval':
      return '#8B7AA8';
    case 'pending_travel_deposit':
      return '#C4A574';
    default:
      return '#2196F3';
  }
}

export function getStatusBackgroundColor(status?: BookingStatus | string) {
  switch (status) {
    case 'confirmed':
      return '#EAF4FE';
    case 'in_progress':
      return '#FFF4E5';
    case 'completed':
      return '#EEF7EE';
    case 'no_show':
      return '#FDECEC';
    case 'cancelled_by_user':
    case 'cancelled_by_provider':
      return '#F3F3F4';
    case 'pending_travel_approval':
      return 'rgba(152, 132, 180, 0.28)';
    case 'pending_travel_deposit':
      return 'rgba(196, 165, 116, 0.30)';
    default:
      return '#EAF4FE';
  }
}

/** Extra shell styles for ghost travel bookings on the schedule grid. */
export function getTravelGhostBarExtras(status?: BookingStatus | string) {
  if (!isTravelGhostBookingStatus(status)) return null;
  return {
    opacity: 0.72,
    borderStyle: 'dashed' as const,
    borderWidth: 1,
    borderColor:
      status === 'pending_travel_deposit'
        ? 'rgba(196, 165, 116, 0.55)'
        : 'rgba(152, 132, 180, 0.55)',
  };
}
