import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Dimensions } from 'react-native';
import { Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { GlassModal } from '../../components/ui';
import { styles } from './calendar-styles';
import { format, addMinutes, setHours, setMinutes, startOfDay } from 'date-fns';
import { ar } from 'date-fns/locale';
import { getTypeName } from '../../lib/calendar/manualBookingHelpers';
import { CustomTextInput } from "../../components/ui/CustomTextInput";
import { ClientNameWithAvatar } from '../clients/ClientNameWithAvatar';
import { Rtl } from '../../lib/setupRTL';


interface AppointmentFormModalProps {
  modalVisible: boolean;
  setModalVisible: (visible: boolean) => void;
  newEvent: any;
  setNewEvent: React.Dispatch<React.SetStateAction<any>>;
  selectedClient: any;
  setSelectedClient: React.Dispatch<React.SetStateAction<any>>;
  setClientPickerOpen: (open: boolean) => void;
  setShouldReopenAddModal: (should: boolean) => void;
  providerServices: any[];
  employees: any[];
  providerProfile: any;
  events: any[];
  activeDropdown: string | null;
  setActiveDropdown: (dropdown: string | null) => void;
  showDropdown: (dropdown: string, ref: any) => void;
  renderServiceDropdown: (onSelect: (val: string) => void, onCancel: () => void, currentVal: string) => React.ReactNode;
  renderTimeDropdown: (onSelect: (val: number) => void, onCancel: () => void, currentVal: number, mode: 'start' | 'end') => React.ReactNode;
  renderEmployeeDropdown: (onSelect: (val: string) => void, onCancel: () => void, currentVal: string) => React.ReactNode;
  supportsBothServiceTypes: boolean;
  serviceRef: React.RefObject<any>;
  startRef: React.RefObject<any>;
  endRef: React.RefObject<any>;
  employeeRef: React.RefObject<any>;
  selectedServiceLabel: string;
  selectedEmployeeLabel: string;
  eligibleManualBookingEmployees: any[];
  startTimeRef: React.RefObject<any>;
  selectedStartTimeLabel: string;
  manualBookingSlotLabels: string[];
  isSaving: boolean;
  handleAddEvent: () => void;
  isExpert: boolean;
}

export function AppointmentFormModal(props: AppointmentFormModalProps) {
  const {
    modalVisible, setModalVisible, newEvent, setNewEvent,
    selectedClient, setSelectedClient, setClientPickerOpen, setShouldReopenAddModal,
    providerServices, employees, providerProfile, events,
    activeDropdown, setActiveDropdown, showDropdown,
    renderServiceDropdown, renderTimeDropdown, renderEmployeeDropdown,
    supportsBothServiceTypes, serviceRef, startRef, endRef, employeeRef,
    selectedServiceLabel, isSaving, handleAddEvent,
    isExpert, selectedEmployeeLabel, eligibleManualBookingEmployees,
    startTimeRef, selectedStartTimeLabel, manualBookingSlotLabels
  } = props;

  return (
      <GlassModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        style={{ width: '90%', maxWidth: 500, maxHeight: '80%' }}
      >
        <View style={styles.glassModalContent}>
            <Text style={styles.modalTitle}>إضافة موعد</Text>
            <ScrollView
              style={styles.addAppointmentFormScroll}
              contentContainerStyle={styles.addAppointmentFormScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
            <Text style={styles.label}>الخدمة</Text>
            <View style={{ position: 'relative', marginBottom: 12 }}>
              <TouchableOpacity
                ref={serviceRef}
                style={[styles.timeInput, activeDropdown === 'service' && styles.timeInputActive]}
                onPress={() => showDropdown('service', serviceRef)}
                activeOpacity={0.7}
              >
                <Text selectable={false} style={styles.timeInputText}>
                  {selectedServiceLabel}
                </Text>
                <View style={styles.timeInputIconDivider}>
                  <Ionicons 
                    name={activeDropdown === 'service' ? "chevron-up" : "chevron-down"} 
                    size={20} 
                    color="rgba(152, 132, 180, 0.6)" 
                  />
                </View>
              </TouchableOpacity>
              {activeDropdown === 'service' && renderServiceDropdown(
                (val) => {
                  const selectedService = providerServices.find(s => s.id === val);
                  const baseDurationMinutes = selectedService?.durationMinutes || 60;
                  const serviceName = selectedService?.name || getTypeName(val);
                  const numberOfPeople = newEvent.numberOfPeople || 1;
                  const totalDurationMinutes = baseDurationMinutes * numberOfPeople;
                  let keepEmployeeId = '';
                  if (employees.length === 1) {
                    keepEmployeeId = employees[0].id;
                  } else if (selectedService && providerProfile?.team) {
                    const day = new Date(newEvent.start);
                    const ok = providerProfile.team.filter((m) => {
                      if (!teamMemberOffersService(toTeamMemberForBooking(m), selectedService)) return false;
                      if (isMemberOffOnDate(toTeamMemberForBooking(m), day)) return false;
                      return true;
                    });
                    if (newEvent.employeeId && ok.some((m) => m.id === newEvent.employeeId)) {
                      keepEmployeeId = newEvent.employeeId;
                    }
                  }
                  let nextStart = newEvent.start;
                  let nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                  if (keepEmployeeId && providerProfile?.team) {
                    const member = providerProfile.team.find((t) => t.id === keepEmployeeId);
                    if (member) {
                      const day = new Date(
                        newEvent.start.getFullYear(),
                        newEvent.start.getMonth(),
                        newEvent.start.getDate()
                      );
                      const slotDur = (selectedService?.durationMinutes || 60) * numberOfPeople;
                      const dates = buildManualBookingSlotDates({
                        day,
                        member: toTeamMemberForBooking(member),
                        slotDurationMinutes: slotDur,
                        bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                        events: events.map((e) => ({
                          start: e.start,
                          end: e.end,
                          employeeId: e.employeeId,
                          bookingStatus: e.bookingStatus,
                        })),
                        employeeId: keepEmployeeId,
                      });
                      if (dates[0]) {
                        nextStart = dates[0];
                        nextEnd = addMinutes(nextStart, slotDur);
                      }
                    }
                  } else if (!keepEmployeeId) {
                    nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                  }
                  setNewEvent({
                    ...newEvent,
                    type: val as any,
                    serviceName,
                    employeeId: keepEmployeeId,
                    start: nextStart,
                    end: nextEnd,
                  });
                  setActiveDropdown(null);
                },
                () => setActiveDropdown(null),
                newEvent.type || ''
              )}
            </View>
            {!newEvent.type ? (
              <Text style={{ color: '#888', fontFamily: 'NotoNaskhArabic_400Regular', marginBottom: 12, textAlign: 'right' }}>
                اختاري الخدمة أولاً لعرض الخبيرات المتاحة والأوقات حسب جدول كل خبيرة.
              </Text>
            ) : (
              <>
            {supportsBothServiceTypes && (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.label}>مكان الخدمة</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.serviceTypeOptionBtn,
                      (newEvent.serviceType || 'location') === 'location' && styles.serviceTypeOptionBtnActive,
                    ]}
                    onPress={() => setNewEvent((prev) => ({ ...prev, serviceType: 'location' }))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.serviceTypeOptionText,
                        (newEvent.serviceType || 'location') === 'location' && styles.serviceTypeOptionTextActive,
                      ]}
                    >
                      {ARTIST_STUDIO_LOCATION_BTN_LABEL}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.serviceTypeOptionBtn,
                      (newEvent.serviceType || 'location') === 'home' && styles.serviceTypeOptionBtnActive,
                    ]}
                    onPress={() => setNewEvent((prev) => ({ ...prev, serviceType: 'home' }))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.serviceTypeOptionText,
                        (newEvent.serviceType || 'location') === 'home' && styles.serviceTypeOptionTextActive,
                      ]}
                    >
                      منزلي
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <Text style={styles.label}>العميلة</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e9ecef' }}>
                {(selectedClient || newEvent.clientName) ? (
                  <ClientNameWithAvatar
                    name={selectedClient?.name || newEvent.clientName}
                    salonClientId={selectedClient?.id}
                    userId={selectedClient?.userId || newEvent.clientId}
                    imageUri={selectedClient?.avatarUrl}
                    colorIndex={selectedClient?.avatarColorIndex}
                    size={28}
                    textStyle={{
                      color: '#333',
                      fontFamily: 'NotoNaskhArabic_400Regular',
                      fontSize: 15,
                      flex: undefined,
                    }}
                    numberOfLines={1}
                  />
                ) : (
                  <Text style={{ color: '#999', fontFamily: 'NotoNaskhArabic_400Regular' }}>
                    لم يتم اختيار عميلة
                  </Text>
                )}
              </View>
              <TouchableOpacity 
                onPress={() => {
                  // iOS/React Native modal stacking can ignore opening a second modal over current one.
                  // Close booking modal first, then open client picker, and reopen after selection.
                  setShouldReopenAddModal(true);
                  setModalVisible(false);
                  setTimeout(() => setClientPickerOpen(true), 120);
                }} 
                style={{ paddingHorizontal: 12, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: '#999', backgroundColor: 'rgba(153, 153, 153, 0.1)' }}
                activeOpacity={0.7}
              >
                <Text style={{ color: '#666', fontFamily: 'NotoNaskhArabic_500Medium' }}>{selectedClient ? 'تغيير' : 'اختيار'}</Text>
              </TouchableOpacity>
            </View>
            <CustomTextInput
              style={[styles.input, { marginBottom: 12 }]}
              placeholder="أو اكتبي اسم عميلة جديدة"
              value={selectedClient ? '' : (newEvent.clientName || '')}
              onChangeText={(text) => {
                setSelectedClient(null);
                setNewEvent((prev) => ({
                  ...prev,
                  clientId: undefined,
                  clientName: text.trim() ? text : undefined,
                }));
              }}
              textAlign="right"
            />
            {employees.length > 1 && (
              <>
                <Text style={styles.label}>الخبيرة</Text>
                <View style={{ position: 'relative', marginBottom: 12 }}>
                  <TouchableOpacity
                    ref={employeeRef}
                    style={[styles.timeInput, activeDropdown === 'employee' && styles.timeInputActive]}
                    onPress={() => showDropdown('employee', employeeRef)}
                    activeOpacity={0.7}
                  >
                    <Text selectable={false} style={styles.timeInputText}>
                      {selectedEmployeeLabel}
                    </Text>
                    <View style={styles.timeInputIconDivider}>
                      <Ionicons 
                        name={activeDropdown === 'employee' ? "chevron-up" : "chevron-down"} 
                        size={20} 
                        color="rgba(152, 132, 180, 0.6)" 
                      />
                    </View>
                  </TouchableOpacity>
                  {activeDropdown === 'employee' && renderEmployeeDropdown(
                    (val) => {
                      const svc = providerServices.find(s => s.id === newEvent.type);
                      if (!svc || !providerProfile?.team) {
                        setNewEvent({ ...newEvent, employeeId: val });
                        setActiveDropdown(null);
                        return;
                      }
                      const member = providerProfile.team.find((t) => t.id === val);
                      if (!member) {
                        setNewEvent({ ...newEvent, employeeId: val });
                        setActiveDropdown(null);
                        return;
                      }
                      const slotDur = svc.durationMinutes * (newEvent.numberOfPeople || 1);
                      const day = new Date(
                        newEvent.start.getFullYear(),
                        newEvent.start.getMonth(),
                        newEvent.start.getDate()
                      );
                      const dates = buildManualBookingSlotDates({
                        day,
                        member: toTeamMemberForBooking(member),
                        slotDurationMinutes: slotDur,
                        bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                        events: events.map((e) => ({
                          start: e.start,
                          end: e.end,
                          employeeId: e.employeeId,
                          bookingStatus: e.bookingStatus,
                        })),
                        employeeId: val,
                      });
                      const first = dates[0] ?? newEvent.start;
                      const newEnd = addMinutes(first, slotDur);
                      setNewEvent({
                        ...newEvent,
                        employeeId: val,
                        start: first,
                        end: newEnd,
                      });
                      setActiveDropdown(null);
                    },
                    () => setActiveDropdown(null),
                    newEvent.employeeId,
                    eligibleManualBookingEmployees
                  )}
                </View>
              </>
            )}
            {eligibleManualBookingEmployees.length === 0 && (
              <Text style={{ color: '#c62828', fontSize: 13, marginBottom: 8, textAlign: 'right', fontFamily: 'NotoNaskhArabic_400Regular' }}>
                لا توجد خبيرة متاحة لهذه الخدمة في هذا اليوم (تحققي من مجموعات الخدمات أو الإجازات).
              </Text>
            )}
            <Text style={styles.label}>وقت البداية</Text>
            <View style={{ position: 'relative', marginBottom: 12 }}>
              <TouchableOpacity
                ref={startTimeRef}
                style={[
                  styles.timeInput,
                  activeDropdown === 'start' && styles.timeInputActive,
                  activeDropdown === 'start' && styles.timeInputConnected,
                  (!newEvent.type || (!newEvent.employeeId && employees.length > 1) || (manualBookingSlotLabels?.length ?? 0) === 0) && { opacity: 0.55 },
                ]}
                onPress={() => {
                  if (!newEvent.type || (!newEvent.employeeId && employees.length > 1)) return;
                  showDropdown('start', startTimeRef);
                }}
                activeOpacity={0.7}
                disabled={!newEvent.type || (!newEvent.employeeId && employees.length > 1) || (manualBookingSlotLabels?.length ?? 0) === 0}
              >
                <Text selectable={false} style={styles.timeInputText}>
                  {selectedStartTimeLabel}
                </Text>
                <View style={styles.timeInputIconDivider}>
                  <Ionicons 
                    name={activeDropdown === 'start' ? "chevron-up" : "time-outline"} 
                    size={20} 
                    color="rgba(180, 132, 132, 0.6)" 
                  />
                </View>
              </TouchableOpacity>
              {activeDropdown === 'start' && renderTimeDropdown(
                (val) => {
                  const newStartTime = setTimeOnDate(newEvent.start, val);
                  const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                  const baseDurationMinutes = selectedService?.durationMinutes || 60;
                  const numberOfPeople = newEvent.numberOfPeople || 1;
                  const totalDurationMinutes = baseDurationMinutes * numberOfPeople;
                  const newEnd = addMinutes(newStartTime, totalDurationMinutes);
                  setNewEvent({
                    ...newEvent,
                    start: newStartTime,
                    end: newEnd,
                  });
                  setActiveDropdown(null);
                },
                () => setActiveDropdown(null),
                getTimeString(newEvent.start),
                true,
                (manualBookingSlotLabels?.length ?? 0) > 0 ? manualBookingSlotLabels : undefined
              )}
            </View>
            <Text style={styles.label}>عدد الأشخاص</Text>
            <View style={[styles.peopleStepperRow, Rtl.rowLtr]}>
              <TouchableOpacity
                onPress={() => {
                  if (newEvent.numberOfPeople > 1) {
                    const newNumberOfPeople = newEvent.numberOfPeople - 1;
                    const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                    const baseDurationMinutes = selectedService?.durationMinutes || 60;
                    const totalDurationMinutes = baseDurationMinutes * newNumberOfPeople;
                    let nextStart = newEvent.start;
                    let nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                    if (newEvent.employeeId && providerProfile?.team && selectedService) {
                      const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
                      if (member) {
                        const day = new Date(
                          newEvent.start.getFullYear(),
                          newEvent.start.getMonth(),
                          newEvent.start.getDate()
                        );
                        const dates = buildManualBookingSlotDates({
                          day,
                          member: toTeamMemberForBooking(member),
                          slotDurationMinutes: totalDurationMinutes,
                          bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                          events: events.map((e) => ({
                            start: e.start,
                            end: e.end,
                            employeeId: e.employeeId,
                            bookingStatus: e.bookingStatus,
                          })),
                          employeeId: newEvent.employeeId,
                        });
                        if (dates.length > 0) {
                          const cur = getTimeString(newEvent.start);
                          const still = dates.some((d) => getTimeString(d) === cur);
                          nextStart = still ? newEvent.start : dates[0]!;
                          nextEnd = addMinutes(nextStart, totalDurationMinutes);
                        }
                      }
                    }
                    setNewEvent({
                      ...newEvent,
                      numberOfPeople: newNumberOfPeople,
                      start: nextStart,
                      end: nextEnd,
                    });
                  }
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  backgroundColor: newEvent.numberOfPeople > 1 ? '#9884b4' : '#e9ecef',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                disabled={newEvent.numberOfPeople <= 1}
                activeOpacity={0.7}
              >
                <Ionicons 
                  name="remove" 
                  size={20} 
                  color={newEvent.numberOfPeople > 1 ? '#fff' : '#999'} 
                />
              </TouchableOpacity>
              <View style={{
                flex: 1,
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 8,
                backgroundColor: '#ffffff',
                borderWidth: 1,
                borderColor: '#e9ecef',
                alignItems: 'center',
              }}>
                <Text style={{
                  fontSize: 18,
                  fontFamily: 'NotoNaskhArabic_600SemiBold',
                  color: '#333',
                }}>
                  {newEvent.numberOfPeople}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  const newNumberOfPeople = newEvent.numberOfPeople + 1;
                  const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                  const baseDurationMinutes = selectedService?.durationMinutes || 60;
                  const totalDurationMinutes = baseDurationMinutes * newNumberOfPeople;
                  let nextStart = newEvent.start;
                  let nextEnd = addMinutes(newEvent.start, totalDurationMinutes);
                  if (newEvent.employeeId && providerProfile?.team && selectedService) {
                    const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
                    if (member) {
                      const day = new Date(
                        newEvent.start.getFullYear(),
                        newEvent.start.getMonth(),
                        newEvent.start.getDate()
                      );
                      const dates = buildManualBookingSlotDates({
                        day,
                        member: toTeamMemberForBooking(member),
                        slotDurationMinutes: totalDurationMinutes,
                        bufferMinutes: providerProfile.bufferTimeMinutes ?? 0,
                        events: events.map((e) => ({
                          start: e.start,
                          end: e.end,
                          employeeId: e.employeeId,
                          bookingStatus: e.bookingStatus,
                        })),
                        employeeId: newEvent.employeeId,
                      });
                      if (dates.length > 0) {
                        const cur = getTimeString(newEvent.start);
                        const still = dates.some((d) => getTimeString(d) === cur);
                        nextStart = still ? newEvent.start : dates[0]!;
                        nextEnd = addMinutes(nextStart, totalDurationMinutes);
                      }
                    }
                  }
                  setNewEvent({
                    ...newEvent,
                    numberOfPeople: newNumberOfPeople,
                    start: nextStart,
                    end: nextEnd,
                  });
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  backgroundColor: '#9884b4',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
              </>
            )}
            <Text style={styles.label}>ملاحظات</Text>
            <CustomTextInput
              style={[styles.input, styles.textArea]}
              placeholder="ملاحظات (اختياري)"
              value={newEvent.notes}
              onChangeText={(text) => setNewEvent({ ...newEvent, notes: text })}
              multiline
              numberOfLines={3}
            />
            </ScrollView>
            <View style={styles.modalFooter}>
              <Button mode="outlined" onPress={() => setModalVisible(false)} style={styles.modalButton}>إلغاء</Button>
              <Button mode="contained" onPress={handleAddEvent} style={[styles.modalButton, styles.addButton]} buttonColor="#9884b4">إضافة</Button>
            </View>
        </View>
      </GlassModal>

  );
}
