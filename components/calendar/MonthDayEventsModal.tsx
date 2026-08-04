import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassModal } from '../../components/ui';
import { DesignSystem } from '../../utils/designSystem';
import { getTimeString, getTypeName } from '../../lib/calendar/manualBookingHelpers';
import type { CalendarEvent, Employee } from '../../types/calendar';
import { ClientNameWithAvatarFromEvent } from '../clients/ClientNameWithAvatar';

interface MonthDayEventsModalProps {
  visible: boolean;
  onClose: () => void;
  selectedDate: Date | null;
  events: CalendarEvent[];
  employees: Employee[];
  providerServices: any[];
  onPressEvent: (event: CalendarEvent) => void;
}

export function MonthDayEventsModal({
  visible,
  onClose,
  selectedDate,
  events,
  employees,
  providerServices,
  onPressEvent,
}: MonthDayEventsModalProps) {
  
  // Filter events for the selected date
  const dayEvents = useMemo(() => {
    if (!selectedDate) return [];
    
    const getLocalDateString = (d: Date): string => {
      const year = d.getFullYear();
      const month = d.getMonth();
      const day = d.getDate();
      return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    };
    
    const selectedDateStr = getLocalDateString(selectedDate);
    
    return events.filter(event => {
      const eventDateStr = getLocalDateString(new Date(event.start));
      return eventDateStr === selectedDateStr;
    }).sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  }, [events, selectedDate]);

  if (!selectedDate) return null;

  return (
    <GlassModal
      visible={visible}
      onClose={onClose}
      style={{ width: '90%', maxWidth: 450, maxHeight: '80%' }}
    >
      <View style={styles.modalContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>
            مواعيد {selectedDate.toLocaleDateString('ar-SA-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Content */}
        <ScrollView 
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {dayEvents.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-clear-outline" size={48} color="#ccc" />
              <Text style={styles.emptyText}>لا توجد مواعيد مسجلة في هذا اليوم.</Text>
            </View>
          ) : (
            dayEvents.map((event, index) => {
              const employee = employees.find(e => e.id === event.employeeId);
              const employeeName = employee?.name || 'غير محدد';
              const serviceName = event.serviceName || getTypeName(event.type, undefined, providerServices);
              
              return (
                <TouchableOpacity
                  key={event.id || index}
                  style={styles.eventCard}
                  activeOpacity={0.7}
                  onPress={() => {
                    onClose();
                    onPressEvent(event);
                  }}
                >
                  <View style={styles.eventTimeBlock}>
                    <Text style={styles.eventTimeText}>{getTimeString(new Date(event.start))}</Text>
                    <Text style={styles.eventTimeSeparator}>إلى</Text>
                    <Text style={styles.eventTimeText}>{getTimeString(new Date(event.end))}</Text>
                  </View>
                  
                  <View style={styles.eventDetails}>
                    <ClientNameWithAvatarFromEvent
                      event={event}
                      size={30}
                      textStyle={styles.eventClientName}
                      numberOfLines={1}
                      fallbackName="عميلة"
                    />
                    <Text style={styles.eventServiceName} numberOfLines={1}>
                      {serviceName}
                    </Text>
                    <View style={styles.employeeBadge}>
                      <Ionicons name="person-outline" size={12} color={DesignSystem.colors.primary} />
                      <Text style={styles.employeeName} numberOfLines={1}>{employeeName}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.eventActions}>
                    <Ionicons name="chevron-back" size={20} color="#ccc" />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </View>
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  modalContent: {
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    paddingBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: 'NotoNaskhArabic_700Bold',
    color: '#333',
    flex: 1,
    textAlign: 'left',
  },
  closeButton: {
    padding: 4,
    marginLeft: 12,
  },
  scrollArea: {
    maxHeight: '100%',
  },
  scrollContent: {
    paddingBottom: 16,
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 16,
    color: '#888',
    marginTop: 16,
  },
  eventCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
    alignItems: 'center',
    shadowColor: "#000000", shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 2,
  },
  eventTimeBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(152, 132, 180, 0.08)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginLeft: 0,
    marginRight: 16,
    minWidth: 80,
  },
  eventTimeText: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 13,
    color: DesignSystem.colors.primary,
  },
  eventTimeSeparator: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 10,
    color: '#888',
    marginVertical: 2,
  },
  eventDetails: {
    flex: 1,
    alignItems: 'flex-start',
  },
  eventClientName: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 16,
    color: '#333',
    marginBottom: 4,
    textAlign: 'left',
  },
  eventServiceName: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    textAlign: 'left',
  },
  employeeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  employeeName: {
    fontFamily: 'NotoNaskhArabic_500Medium',
    fontSize: 11,
    color: '#555',
  },
  eventActions: {
    marginLeft: 12,
    justifyContent: 'center',
  },
});
