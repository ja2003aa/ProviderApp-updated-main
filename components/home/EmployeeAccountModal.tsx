/**
 * EmployeeAccountModal
 * Full-screen modal for employee profile editing.
 * Extracted from home.tsx — receives all state/handlers via props from useEmployeeAccountModal.
 */

import React from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Platform,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { DesignSystem } from '../../utils/designSystem';
import { CustomTextInput } from "../../components/ui/CustomTextInput";
import { formatGregorianDate } from '../../lib/utils';


const ACCENT = DesignSystem.colors.primary;

type OffPeriod = { date: string } | { startDate: string; endDate: string };

interface Props {
  visible: boolean;
  onClose: () => void;
  loading: boolean;
  employeeData: any;

  // Edit fields
  editingName: string;
  setEditingName: (v: string) => void;
  editingRole: string;
  setEditingRole: (v: string) => void;
  editingPhoto: string | null;
  setEditingPhoto: (v: string | null) => void;
  editingServiceTags: string[];
  availableServiceGroups: string[];
  uploadingPhoto: boolean;
  saving: boolean;

  // Actions
  handlePhotoUpload: () => void;
  toggleServiceTag: (tag: string) => void;
  handleSave: () => void;

  // Time picker modal (nested)
  showTimePickerModal: boolean;
  tempHour: number;
  setTempHour: (v: number) => void;
  tempMinute: number;
  setTempMinute: (v: number) => void;
  saveTime: () => void;

  // Off-period modal (nested)
  showOffPeriodModal: boolean;
  closeOffPeriodModal: () => void;
  editingOffPeriodIndex: number | null;
  offPeriodType: 'single' | 'range';
  setOffPeriodType: (v: 'single' | 'range') => void;
  singleOffDate: Date | null;
  setSingleOffDate: (v: Date | null) => void;
  showSingleDatePicker: boolean;
  setShowSingleDatePicker: (v: boolean) => void;
  rangeStartDate: Date | null;
  setRangeStartDate: (v: Date | null) => void;
  rangeEndDate: Date | null;
  setRangeEndDate: (v: Date | null) => void;
  showRangeStartPicker: boolean;
  setShowRangeStartPicker: (v: boolean) => void;
  showRangeEndPicker: boolean;
  setShowRangeEndPicker: (v: boolean) => void;
  saveOffPeriod: () => void;
  getTodayAtMidnight: () => Date;
}

export function EmployeeAccountModal({
  visible, onClose, loading, employeeData,
  editingName, setEditingName,
  editingRole, setEditingRole,
  editingPhoto, setEditingPhoto,
  editingServiceTags, availableServiceGroups,
  uploadingPhoto, saving,
  handlePhotoUpload, toggleServiceTag, handleSave,
  showTimePickerModal, tempHour, setTempHour, tempMinute, setTempMinute, saveTime,
  showOffPeriodModal, closeOffPeriodModal, editingOffPeriodIndex,
  offPeriodType, setOffPeriodType,
  singleOffDate, setSingleOffDate, showSingleDatePicker, setShowSingleDatePicker,
  rangeStartDate, setRangeStartDate, rangeEndDate, setRangeEndDate,
  showRangeStartPicker, setShowRangeStartPicker,
  showRangeEndPicker, setShowRangeEndPicker,
  saveOffPeriod, getTodayAtMidnight,
}: Props) {
  return (
    <>
      {/* ── Main Employee Account Modal ───────────────────────────── */}
      <Modal
        visible={visible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClose}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            style={styles.modalContent}
            contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 24 }}
            showsVerticalScrollIndicator={true}
          >
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>إدارة الحساب</Text>
              <TouchableOpacity onPress={onClose}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="large" color={ACCENT} />
                <Text style={styles.modalText}>جاري تحميل البيانات...</Text>
              </View>
            ) : employeeData ? (
              <>
                {/* Photo Upload */}
                <View style={styles.employeeField}>
                  <Text style={styles.employeeLabel}>الصورة الشخصية</Text>
                  <View style={styles.imageUploadContainer}>
                    {editingPhoto ? (
                      <View style={styles.imagePreview}>
                        <Image source={{ uri: editingPhoto }} style={styles.imagePreviewImage} />
                        <TouchableOpacity
                          style={styles.imageRemoveBtn}
                          onPress={() => setEditingPhoto(null)}
                        >
                          <Ionicons name="close-circle" size={24} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.imagePlaceholder}
                        onPress={handlePhotoUpload}
                        disabled={uploadingPhoto}
                      >
                        <Ionicons name="person" size={40} color="#ccc" />
                        <Text style={styles.imagePlaceholderText}>لا توجد صورة</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.imageUploadBtn, uploadingPhoto && styles.imageUploadBtnDisabled]}
                      onPress={handlePhotoUpload}
                      disabled={!!uploadingPhoto}
                    >
                      {uploadingPhoto ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                          <Text style={styles.imageUploadBtnText}>
                            {editingPhoto ? 'تغيير الصورة' : 'رفع صورة'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Name */}
                <View style={styles.employeeField}>
                  <Text style={styles.employeeLabel}>الاسم *</Text>
                  <CustomTextInput
                    value={editingName}
                    onChangeText={setEditingName}
                    style={styles.employeeInput}
                    placeholder="اسمك"
                    textAlign="right"
                  />
                </View>

                {/* Role */}
                <View style={styles.employeeField}>
                  <Text style={styles.employeeLabel}>الدور الوظيفي *</Text>
                  <CustomTextInput
                    value={editingRole}
                    onChangeText={setEditingRole}
                    style={styles.employeeInput}
                    placeholder="مثال: مصففة شعر، خبيرة مكياج"
                    textAlign="right"
                  />
                </View>

                {/* Service Tags */}
                <View style={styles.employeeField}>
                  <Text style={styles.employeeLabel}>علامات الخدمة *</Text>
                  <Text style={[styles.employeeHint, { marginBottom: 12 }]}>
                    اختري واحدة على الأقل من المجموعات المتوفرة
                  </Text>
                  {availableServiceGroups.length === 0 ? (
                    <View>
                      <Text style={[styles.employeeHint, { color: '#999', marginBottom: 8 }]}>
                        لا توجد مجموعات خدمات متاحة.
                      </Text>
                      <Text style={[styles.employeeHint, { color: '#666', fontSize: 12 }]}>
                        يرجى إضافة خدمات في صفحة &quot;إدارة الحساب&quot; أولاً، وتأكدي من إدخال &quot;المجموعة&quot; لكل خدمة.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.tagsContainer}>
                      {availableServiceGroups.map((group) => {
                        const isSelected = editingServiceTags.includes(group);
                        return (
                          <TouchableOpacity
                            key={group}
                            style={[styles.tagButton, isSelected && styles.tagButtonSelected]}
                            onPress={() => toggleServiceTag(group)}
                          >
                            <Text style={[styles.tagButtonText, isSelected && styles.tagButtonTextSelected]}>
                              {group}
                            </Text>
                            {isSelected && (
                              <Ionicons name="checkmark" size={18} color="#fff" style={{ marginRight: 6 }} />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>

                <View style={[styles.employeeField, { marginTop: 24 }]}>
                  <Text style={[styles.employeeHint, { textAlign: 'right' }]}>
                    ساعات العمل والإجازات تُعدَّل من أيقونة الساعة في التقويم.
                  </Text>
                </View>

                {/* Save Button */}
                <TouchableOpacity
                  style={[styles.saveEmployeeBtn, saving && styles.saveEmployeeBtnDisabled]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  <Text style={styles.saveEmployeeBtnText}>
                    {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.modalLoading}>
                <Text style={styles.modalText}>لا توجد بيانات متاحة</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* ── Time Picker Modal ─────────────────────────────────────── */}
      <Modal
        visible={showTimePickerModal}
        transparent={true}
        animationType="fade"
        onRequestClose={saveTime}
      >
        <TouchableOpacity style={styles.timePickerOverlay} activeOpacity={1} onPress={saveTime}>
          <View style={styles.timePickerContent}>
            <View style={styles.timePickerHeader}>
              <Text style={styles.timePickerTitle}>اختاري الوقت</Text>
              <TouchableOpacity onPress={saveTime}>
                <Ionicons name="checkmark" size={24} color={ACCENT} />
              </TouchableOpacity>
            </View>
            <View style={styles.timePickerBody}>
              {/* Hour picker */}
              <View style={styles.timePickerRow}>
                <Text style={styles.timePickerLabel}>الساعة:</Text>
                <View style={styles.timePickerScroll}>
                  {Array.from({ length: 24 }, (_, i) => i).map((hour) => (
                    <TouchableOpacity
                      key={hour}
                      style={[styles.timePickerOption, tempHour === hour && styles.timePickerOptionSelected]}
                      onPress={() => setTempHour(hour)}
                    >
                      <Text style={[styles.timePickerOptionText, tempHour === hour && styles.timePickerOptionTextSelected]}>
                        {hour.toString().padStart(2, '0')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {/* Minute picker */}
              <View style={styles.timePickerRow}>
                <Text style={styles.timePickerLabel}>الدقيقة:</Text>
                <View style={styles.timePickerScroll}>
                  {[0, 15, 30, 45].map((minute) => (
                    <TouchableOpacity
                      key={minute}
                      style={[styles.timePickerOption, tempMinute === minute && styles.timePickerOptionSelected]}
                      onPress={() => setTempMinute(minute)}
                    >
                      <Text style={[styles.timePickerOptionText, tempMinute === minute && styles.timePickerOptionTextSelected]}>
                        {minute.toString().padStart(2, '00')}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── Off Period Modal ──────────────────────────────────────── */}
      <Modal
        visible={showOffPeriodModal && visible}
        transparent={true}
        animationType="slide"
        onRequestClose={closeOffPeriodModal}
      >
        <View style={styles.offPeriodModalOverlay}>
          <View style={styles.offPeriodModalContent}>
            <ScrollView
              contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16 }}
              showsVerticalScrollIndicator={true}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {editingOffPeriodIndex !== null ? 'تعديل الإجازة' : 'إضافة إجازة'}
                </Text>
                <TouchableOpacity onPress={closeOffPeriodModal}>
                  <Ionicons name="close" size={24} color="#666" />
                </TouchableOpacity>
              </View>

              {/* Type selector */}
              <View style={styles.offPeriodTypeSelector}>
                {(['single', 'range'] as const).map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.offPeriodTypeButton, offPeriodType === type && styles.offPeriodTypeButtonActive]}
                    onPress={() => setOffPeriodType(type)}
                  >
                    <Text style={[styles.offPeriodTypeButtonText, offPeriodType === type && styles.offPeriodTypeButtonTextActive]}>
                      {type === 'single' ? 'يوم واحد' : 'فترة'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Single date */}
              {offPeriodType === 'single' && (
                <View style={[styles.field, { alignItems: 'flex-start' }]}>
                  <Text style={styles.label}>التاريخ</Text>
                  <TouchableOpacity style={styles.dateButton} onPress={() => setShowSingleDatePicker(true)}>
                    <Text style={styles.dateButtonText}>
                      {singleOffDate ? formatGregorianDate(singleOffDate) : 'اختاري التاريخ'}
                    </Text>
                    <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                  </TouchableOpacity>
                  {showSingleDatePicker && (
                    Platform.OS === 'ios' ? (
                      <Modal visible={showSingleDatePicker} transparent animationType="slide" onRequestClose={() => setShowSingleDatePicker(false)}>
                        <TouchableOpacity style={styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowSingleDatePicker(false)}>
                          <TouchableOpacity style={styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                            <View style={styles.datePickerModalHeader}>
                              <Text style={styles.datePickerModalTitle}>اختاري التاريخ</Text>
                              <TouchableOpacity onPress={() => setShowSingleDatePicker(false)}>
                                <Ionicons name="checkmark" size={24} color={ACCENT} />
                              </TouchableOpacity>
                            </View>
                            <DateTimePicker
                              value={singleOffDate || getTodayAtMidnight()}
                              mode="date" display="spinner"
                              minimumDate={getTodayAtMidnight()}
                              onChange={(_, selectedDate) => {
                                if (selectedDate) {
                                  const today = getTodayAtMidnight();
                                  const sel = new Date(selectedDate);
                                  sel.setHours(0, 0, 0, 0);
                                  if (sel >= today) setSingleOffDate(selectedDate);
                                }
                              }}
                              style={styles.datePickerIOS}
                            />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      </Modal>
                    ) : (
                      <DateTimePicker
                        value={singleOffDate || getTodayAtMidnight()}
                        mode="date" display="default"
                        minimumDate={getTodayAtMidnight()}
                        onChange={(event, selectedDate) => {
                          setShowSingleDatePicker(false);
                          if (event.type === 'set' && selectedDate) {
                            const today = getTodayAtMidnight();
                            const sel = new Date(selectedDate);
                            sel.setHours(0, 0, 0, 0);
                            if (sel >= today) setSingleOffDate(selectedDate);
                          }
                        }}
                      />
                    )
                  )}
                </View>
              )}

              {/* Date range */}
              {offPeriodType === 'range' && (
                <View>
                  {/* Start date */}
                  <View style={[styles.field, { alignItems: 'flex-start' }]}>
                    <Text style={styles.label}>تاريخ البداية</Text>
                    <TouchableOpacity style={styles.dateButton} onPress={() => setShowRangeStartPicker(true)}>
                      <Text style={styles.dateButtonText}>
                        {rangeStartDate ? formatGregorianDate(rangeStartDate) : 'اختاري تاريخ البداية'}
                      </Text>
                      <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                    </TouchableOpacity>
                    {showRangeStartPicker && (
                      Platform.OS === 'ios' ? (
                        <Modal visible={showRangeStartPicker} transparent animationType="slide" onRequestClose={() => setShowRangeStartPicker(false)}>
                          <TouchableOpacity style={styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowRangeStartPicker(false)}>
                            <TouchableOpacity style={styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                              <View style={styles.datePickerModalHeader}>
                                <Text style={styles.datePickerModalTitle}>تاريخ البداية</Text>
                                <TouchableOpacity onPress={() => setShowRangeStartPicker(false)}>
                                  <Ionicons name="checkmark" size={24} color={ACCENT} />
                                </TouchableOpacity>
                              </View>
                              <DateTimePicker
                                value={rangeStartDate || getTodayAtMidnight()}
                                mode="date" display="spinner"
                                minimumDate={getTodayAtMidnight()}
                                onChange={(_, selectedDate) => {
                                  if (selectedDate) {
                                    const today = getTodayAtMidnight();
                                    const sel = new Date(selectedDate);
                                    sel.setHours(0, 0, 0, 0);
                                    if (sel >= today) setRangeStartDate(selectedDate);
                                  }
                                }}
                                style={styles.datePickerIOS}
                              />
                            </TouchableOpacity>
                          </TouchableOpacity>
                        </Modal>
                      ) : (
                        <DateTimePicker
                          value={rangeStartDate || getTodayAtMidnight()}
                          mode="date" display="default"
                          minimumDate={getTodayAtMidnight()}
                          onChange={(event, selectedDate) => {
                            setShowRangeStartPicker(false);
                            if (event.type === 'set' && selectedDate) {
                              const today = getTodayAtMidnight();
                              const sel = new Date(selectedDate);
                              sel.setHours(0, 0, 0, 0);
                              if (sel >= today) setRangeStartDate(selectedDate);
                            }
                          }}
                        />
                      )
                    )}
                  </View>

                  {/* End date */}
                  <View style={[styles.field, { alignItems: 'flex-start' }]}>
                    <Text style={styles.label}>تاريخ النهاية</Text>
                    <TouchableOpacity style={styles.dateButton} onPress={() => setShowRangeEndPicker(true)}>
                      <Text style={styles.dateButtonText}>
                        {rangeEndDate ? formatGregorianDate(rangeEndDate) : 'اختاري تاريخ النهاية'}
                      </Text>
                      <Ionicons name="calendar-outline" size={20} color={ACCENT} />
                    </TouchableOpacity>
                    {showRangeEndPicker && (
                      Platform.OS === 'ios' ? (
                        <Modal visible={showRangeEndPicker} transparent animationType="slide" onRequestClose={() => setShowRangeEndPicker(false)}>
                          <TouchableOpacity style={styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowRangeEndPicker(false)}>
                            <TouchableOpacity style={styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                              <View style={styles.datePickerModalHeader}>
                                <Text style={styles.datePickerModalTitle}>تاريخ النهاية</Text>
                                <TouchableOpacity onPress={() => setShowRangeEndPicker(false)}>
                                  <Ionicons name="checkmark" size={24} color={ACCENT} />
                                </TouchableOpacity>
                              </View>
                              <DateTimePicker
                                value={rangeEndDate || getTodayAtMidnight()}
                                mode="date" display="spinner"
                                minimumDate={rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0,0,0,0); return s; })() : getTodayAtMidnight()}
                                onChange={(_, selectedDate) => {
                                  if (selectedDate) {
                                    const minDate = rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0,0,0,0); return s; })() : getTodayAtMidnight();
                                    const sel = new Date(selectedDate);
                                    sel.setHours(0, 0, 0, 0);
                                    if (sel >= minDate) setRangeEndDate(selectedDate);
                                  }
                                }}
                                style={styles.datePickerIOS}
                              />
                            </TouchableOpacity>
                          </TouchableOpacity>
                        </Modal>
                      ) : (
                        <DateTimePicker
                          value={rangeEndDate || getTodayAtMidnight()}
                          mode="date" display="default"
                          minimumDate={rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0,0,0,0); return s; })() : getTodayAtMidnight()}
                          onChange={(event, selectedDate) => {
                            setShowRangeEndPicker(false);
                            if (event.type === 'set' && selectedDate) {
                              const minDate = rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0,0,0,0); return s; })() : getTodayAtMidnight();
                              const sel = new Date(selectedDate);
                              sel.setHours(0, 0, 0, 0);
                              if (sel >= minDate) setRangeEndDate(selectedDate);
                            }
                          }}
                        />
                      )
                    )}
                  </View>
                </View>
              )}

              {/* Actions */}
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={closeOffPeriodModal}>
                  <Text style={styles.cancelBtnText}>إلغاء</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveBtn,
                    ((offPeriodType === 'single' && !singleOffDate) ||
                      (offPeriodType === 'range' && (!rangeStartDate || !rangeEndDate))) &&
                      styles.saveBtnDisabled,
                  ]}
                  onPress={saveOffPeriod}
                  disabled={
                    (offPeriodType === 'single' && !singleOffDate) ||
                    (offPeriodType === 'range' && (!rangeStartDate || !rangeEndDate))
                  }
                >
                  <Text style={styles.saveBtnText}>حفظ</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
  },
  modalLoading: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  modalText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  employeeField: {
    marginBottom: 20,
  },
  employeeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
    marginBottom: 8,
  },
  employeeHint: {
    fontSize: 13,
    color: '#888',
    textAlign: 'right',
  },
  employeeInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#333',
    backgroundColor: '#fafafa',
  },
  imageUploadContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  imagePreview: {
    position: 'relative',
  },
  imagePreviewImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  imageRemoveBtn: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#666',
    borderRadius: 12,
  },
  imagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    fontSize: 10,
    color: '#aaa',
    textAlign: 'center',
    marginTop: 4,
  },
  imageUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ACCENT,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  imageUploadBtnDisabled: {
    opacity: 0.6,
  },
  imageUploadBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#fafafa',
  },
  tagButtonSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  tagButtonText: {
    fontSize: 13,
    color: '#555',
  },
  tagButtonTextSelected: {
    color: '#fff',
    fontWeight: '500',
  },
  saveEmployeeBtn: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  saveEmployeeBtnDisabled: {
    opacity: 0.6,
  },
  saveEmployeeBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  // Time picker
  timePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timePickerContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '80%',
  },
  timePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  timePickerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  timePickerBody: {
    gap: 12,
  },
  timePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timePickerLabel: {
    fontSize: 14,
    color: '#666',
    width: 60,
    textAlign: 'right',
  },
  timePickerScroll: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  timePickerOption: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  timePickerOptionSelected: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  timePickerOptionText: {
    fontSize: 13,
    color: '#555',
  },
  timePickerOptionTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  // Off period modal
  offPeriodModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  offPeriodModalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  offPeriodTypeSelector: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
    marginBottom: 16,
  },
  offPeriodTypeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fafafa',
  },
  offPeriodTypeButtonActive: {
    backgroundColor: ACCENT,
  },
  offPeriodTypeButtonText: {
    fontSize: 14,
    color: '#666',
  },
  offPeriodTypeButtonTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textAlign: 'right',
    marginBottom: 8,
  },
  dateButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fafafa',
  },
  dateButtonText: {
    fontSize: 14,
    color: '#333',
  },
  datePickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  datePickerModalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  datePickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  datePickerModalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  datePickerIOS: {
    height: 200,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    color: '#666',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: ACCENT,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
