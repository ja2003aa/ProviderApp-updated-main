import type { BookingStatus } from '../../types/calendar';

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
    default:
      return '#EAF4FE';
  }
}
