"use strict";
/**
 * EmployeeAccountModal
 * Full-screen modal for employee profile editing.
 * Extracted from home.tsx — receives all state/handlers via props from useEmployeeAccountModal.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeAccountModal = EmployeeAccountModal;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const datetimepicker_1 = __importDefault(require("@react-native-community/datetimepicker"));
const designSystem_1 = require("../../utils/designSystem");
const CustomTextInput_1 = require("../../components/ui/CustomTextInput");
const ACCENT = designSystem_1.DesignSystem.colors.primary;
function EmployeeAccountModal({ visible, onClose, loading, employeeData, editingName, setEditingName, editingRole, setEditingRole, editingPhoto, setEditingPhoto, editingServiceTags, availableServiceGroups, uploadingPhoto, saving, handlePhotoUpload, toggleServiceTag, handleSave, showTimePickerModal, tempHour, setTempHour, tempMinute, setTempMinute, saveTime, showOffPeriodModal, closeOffPeriodModal, editingOffPeriodIndex, offPeriodType, setOffPeriodType, singleOffDate, setSingleOffDate, showSingleDatePicker, setShowSingleDatePicker, rangeStartDate, setRangeStartDate, rangeEndDate, setRangeEndDate, showRangeStartPicker, setShowRangeStartPicker, showRangeEndPicker, setShowRangeEndPicker, saveOffPeriod, getTodayAtMidnight, }) {
    return (<>
      {/* ── Main Employee Account Modal ───────────────────────────── */}
      <react_native_1.Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
        <react_native_1.View style={styles.modalOverlay}>
          <react_native_1.ScrollView style={styles.modalContent} contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 24 }} showsVerticalScrollIndicator={true}>
            {/* Header */}
            <react_native_1.View style={styles.modalHeader}>
              <react_native_1.Text style={styles.modalTitle}>إدارة الحساب</react_native_1.Text>
              <react_native_1.TouchableOpacity onPress={onClose}>
                <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>

            {loading ? (<react_native_1.View style={styles.modalLoading}>
                <react_native_1.ActivityIndicator size="large" color={ACCENT}/>
                <react_native_1.Text style={styles.modalText}>جاري تحميل البيانات...</react_native_1.Text>
              </react_native_1.View>) : employeeData ? (<>
                {/* Photo Upload */}
                <react_native_1.View style={styles.employeeField}>
                  <react_native_1.Text style={styles.employeeLabel}>الصورة الشخصية</react_native_1.Text>
                  <react_native_1.View style={styles.imageUploadContainer}>
                    {editingPhoto ? (<react_native_1.View style={styles.imagePreview}>
                        <react_native_1.Image source={{ uri: editingPhoto }} style={styles.imagePreviewImage}/>
                        <react_native_1.TouchableOpacity style={styles.imageRemoveBtn} onPress={() => setEditingPhoto(null)}>
                          <vector_icons_1.Ionicons name="close-circle" size={24} color="#fff"/>
                        </react_native_1.TouchableOpacity>
                      </react_native_1.View>) : (<react_native_1.TouchableOpacity style={styles.imagePlaceholder} onPress={handlePhotoUpload} disabled={uploadingPhoto}>
                        <vector_icons_1.Ionicons name="person" size={40} color="#ccc"/>
                        <react_native_1.Text style={styles.imagePlaceholderText}>لا توجد صورة</react_native_1.Text>
                      </react_native_1.TouchableOpacity>)}
                    <react_native_1.TouchableOpacity style={[styles.imageUploadBtn, uploadingPhoto && styles.imageUploadBtnDisabled]} onPress={handlePhotoUpload} disabled={!!uploadingPhoto}>
                      {uploadingPhoto ? (<react_native_1.ActivityIndicator size="small" color="#fff"/>) : (<>
                          <vector_icons_1.Ionicons name="cloud-upload-outline" size={20} color="#fff"/>
                          <react_native_1.Text style={styles.imageUploadBtnText}>
                            {editingPhoto ? 'تغيير الصورة' : 'رفع صورة'}
                          </react_native_1.Text>
                        </>)}
                    </react_native_1.TouchableOpacity>
                  </react_native_1.View>
                </react_native_1.View>

                {/* Name */}
                <react_native_1.View style={styles.employeeField}>
                  <react_native_1.Text style={styles.employeeLabel}>الاسم *</react_native_1.Text>
                  <CustomTextInput_1.CustomTextInput value={editingName} onChangeText={setEditingName} style={styles.employeeInput} placeholder="اسمك" textAlign="right"/>
                </react_native_1.View>

                {/* Role */}
                <react_native_1.View style={styles.employeeField}>
                  <react_native_1.Text style={styles.employeeLabel}>الدور الوظيفي *</react_native_1.Text>
                  <CustomTextInput_1.CustomTextInput value={editingRole} onChangeText={setEditingRole} style={styles.employeeInput} placeholder="مثال: مصففة شعر، خبيرة مكياج" textAlign="right"/>
                </react_native_1.View>

                {/* Service Tags */}
                <react_native_1.View style={styles.employeeField}>
                  <react_native_1.Text style={styles.employeeLabel}>علامات الخدمة *</react_native_1.Text>
                  <react_native_1.Text style={[styles.employeeHint, { marginBottom: 12 }]}>
                    اختري واحدة على الأقل من المجموعات المتوفرة
                  </react_native_1.Text>
                  {availableServiceGroups.length === 0 ? (<react_native_1.View>
                      <react_native_1.Text style={[styles.employeeHint, { color: '#999', marginBottom: 8 }]}>
                        لا توجد مجموعات خدمات متاحة.
                      </react_native_1.Text>
                      <react_native_1.Text style={[styles.employeeHint, { color: '#666', fontSize: 12 }]}>
                        يرجى إضافة خدمات في صفحة &quot;إدارة الحساب&quot; أولاً، وتأكد من إدخال &quot;المجموعة&quot; لكل خدمة.
                      </react_native_1.Text>
                    </react_native_1.View>) : (<react_native_1.View style={styles.tagsContainer}>
                      {availableServiceGroups.map((group) => {
                    const isSelected = editingServiceTags.includes(group);
                    return (<react_native_1.TouchableOpacity key={group} style={[styles.tagButton, isSelected && styles.tagButtonSelected]} onPress={() => toggleServiceTag(group)}>
                            <react_native_1.Text style={[styles.tagButtonText, isSelected && styles.tagButtonTextSelected]}>
                              {group}
                            </react_native_1.Text>
                            {isSelected && (<vector_icons_1.Ionicons name="checkmark" size={18} color="#fff" style={{ marginRight: 6 }}/>)}
                          </react_native_1.TouchableOpacity>);
                })}
                    </react_native_1.View>)}
                </react_native_1.View>

                <react_native_1.View style={[styles.employeeField, { marginTop: 24 }]}>
                  <react_native_1.Text style={[styles.employeeHint, { textAlign: 'right' }]}>
                    ساعات العمل والإجازات تُعدَّل من أيقونة الساعة في التقويم.
                  </react_native_1.Text>
                </react_native_1.View>

                {/* Save Button */}
                <react_native_1.TouchableOpacity style={[styles.saveEmployeeBtn, saving && styles.saveEmployeeBtnDisabled]} onPress={handleSave} disabled={saving}>
                  <react_native_1.Text style={styles.saveEmployeeBtnText}>
                    {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                  </react_native_1.Text>
                </react_native_1.TouchableOpacity>
              </>) : (<react_native_1.View style={styles.modalLoading}>
                <react_native_1.Text style={styles.modalText}>لا توجد بيانات متاحة</react_native_1.Text>
              </react_native_1.View>)}
          </react_native_1.ScrollView>
        </react_native_1.View>
      </react_native_1.Modal>

      {/* ── Time Picker Modal ─────────────────────────────────────── */}
      <react_native_1.Modal visible={showTimePickerModal} transparent={true} animationType="fade" onRequestClose={saveTime}>
        <react_native_1.TouchableOpacity style={styles.timePickerOverlay} activeOpacity={1} onPress={saveTime}>
          <react_native_1.View style={styles.timePickerContent}>
            <react_native_1.View style={styles.timePickerHeader}>
              <react_native_1.Text style={styles.timePickerTitle}>اختاري الوقت</react_native_1.Text>
              <react_native_1.TouchableOpacity onPress={saveTime}>
                <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>
            <react_native_1.View style={styles.timePickerBody}>
              {/* Hour picker */}
              <react_native_1.View style={styles.timePickerRow}>
                <react_native_1.Text style={styles.timePickerLabel}>الساعة:</react_native_1.Text>
                <react_native_1.View style={styles.timePickerScroll}>
                  {Array.from({ length: 24 }, (_, i) => i).map((hour) => (<react_native_1.TouchableOpacity key={hour} style={[styles.timePickerOption, tempHour === hour && styles.timePickerOptionSelected]} onPress={() => setTempHour(hour)}>
                      <react_native_1.Text style={[styles.timePickerOptionText, tempHour === hour && styles.timePickerOptionTextSelected]}>
                        {hour.toString().padStart(2, '0')}
                      </react_native_1.Text>
                    </react_native_1.TouchableOpacity>))}
                </react_native_1.View>
              </react_native_1.View>
              {/* Minute picker */}
              <react_native_1.View style={styles.timePickerRow}>
                <react_native_1.Text style={styles.timePickerLabel}>الدقيقة:</react_native_1.Text>
                <react_native_1.View style={styles.timePickerScroll}>
                  {[0, 15, 30, 45].map((minute) => (<react_native_1.TouchableOpacity key={minute} style={[styles.timePickerOption, tempMinute === minute && styles.timePickerOptionSelected]} onPress={() => setTempMinute(minute)}>
                      <react_native_1.Text style={[styles.timePickerOptionText, tempMinute === minute && styles.timePickerOptionTextSelected]}>
                        {minute.toString().padStart(2, '00')}
                      </react_native_1.Text>
                    </react_native_1.TouchableOpacity>))}
                </react_native_1.View>
              </react_native_1.View>
            </react_native_1.View>
          </react_native_1.View>
        </react_native_1.TouchableOpacity>
      </react_native_1.Modal>

      {/* ── Off Period Modal ──────────────────────────────────────── */}
      <react_native_1.Modal visible={showOffPeriodModal && visible} transparent={true} animationType="slide" onRequestClose={closeOffPeriodModal}>
        <react_native_1.View style={styles.offPeriodModalOverlay}>
          <react_native_1.View style={styles.offPeriodModalContent}>
            <react_native_1.ScrollView contentContainerStyle={{ paddingBottom: 24, paddingHorizontal: 16 }} showsVerticalScrollIndicator={true}>
              <react_native_1.View style={styles.modalHeader}>
                <react_native_1.Text style={styles.modalTitle}>
                  {editingOffPeriodIndex !== null ? 'تعديل الإجازة' : 'إضافة إجازة'}
                </react_native_1.Text>
                <react_native_1.TouchableOpacity onPress={closeOffPeriodModal}>
                  <vector_icons_1.Ionicons name="close" size={24} color="#666"/>
                </react_native_1.TouchableOpacity>
              </react_native_1.View>

              {/* Type selector */}
              <react_native_1.View style={styles.offPeriodTypeSelector}>
                {['single', 'range'].map((type) => (<react_native_1.TouchableOpacity key={type} style={[styles.offPeriodTypeButton, offPeriodType === type && styles.offPeriodTypeButtonActive]} onPress={() => setOffPeriodType(type)}>
                    <react_native_1.Text style={[styles.offPeriodTypeButtonText, offPeriodType === type && styles.offPeriodTypeButtonTextActive]}>
                      {type === 'single' ? 'يوم واحد' : 'فترة'}
                    </react_native_1.Text>
                  </react_native_1.TouchableOpacity>))}
              </react_native_1.View>

              {/* Single date */}
              {offPeriodType === 'single' && (<react_native_1.View style={[styles.field, { alignItems: 'flex-start' }]}>
                  <react_native_1.Text style={styles.label}>التاريخ</react_native_1.Text>
                  <react_native_1.TouchableOpacity style={styles.dateButton} onPress={() => setShowSingleDatePicker(true)}>
                    <react_native_1.Text style={styles.dateButtonText}>
                      {singleOffDate ? singleOffDate.toLocaleDateString('en-US') : 'اختاري التاريخ'}
                    </react_native_1.Text>
                    <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
                  </react_native_1.TouchableOpacity>
                  {showSingleDatePicker && (react_native_1.Platform.OS === 'ios' ? (<react_native_1.Modal visible={showSingleDatePicker} transparent animationType="slide" onRequestClose={() => setShowSingleDatePicker(false)}>
                        <react_native_1.TouchableOpacity style={styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowSingleDatePicker(false)}>
                          <react_native_1.TouchableOpacity style={styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                            <react_native_1.View style={styles.datePickerModalHeader}>
                              <react_native_1.Text style={styles.datePickerModalTitle}>اختاري التاريخ</react_native_1.Text>
                              <react_native_1.TouchableOpacity onPress={() => setShowSingleDatePicker(false)}>
                                <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
                              </react_native_1.TouchableOpacity>
                            </react_native_1.View>
                            <datetimepicker_1.default value={singleOffDate || getTodayAtMidnight()} mode="date" display="spinner" minimumDate={getTodayAtMidnight()} onChange={(_, selectedDate) => {
                    if (selectedDate) {
                        const today = getTodayAtMidnight();
                        const sel = new Date(selectedDate);
                        sel.setHours(0, 0, 0, 0);
                        if (sel >= today)
                            setSingleOffDate(selectedDate);
                    }
                }} style={styles.datePickerIOS}/>
                          </react_native_1.TouchableOpacity>
                        </react_native_1.TouchableOpacity>
                      </react_native_1.Modal>) : (<datetimepicker_1.default value={singleOffDate || getTodayAtMidnight()} mode="date" display="default" minimumDate={getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    setShowSingleDatePicker(false);
                    if (event.type === 'set' && selectedDate) {
                        const today = getTodayAtMidnight();
                        const sel = new Date(selectedDate);
                        sel.setHours(0, 0, 0, 0);
                        if (sel >= today)
                            setSingleOffDate(selectedDate);
                    }
                }}/>))}
                </react_native_1.View>)}

              {/* Date range */}
              {offPeriodType === 'range' && (<react_native_1.View>
                  {/* Start date */}
                  <react_native_1.View style={[styles.field, { alignItems: 'flex-start' }]}>
                    <react_native_1.Text style={styles.label}>تاريخ البداية</react_native_1.Text>
                    <react_native_1.TouchableOpacity style={styles.dateButton} onPress={() => setShowRangeStartPicker(true)}>
                      <react_native_1.Text style={styles.dateButtonText}>
                        {rangeStartDate ? rangeStartDate.toLocaleDateString('en-US') : 'اختاري تاريخ البداية'}
                      </react_native_1.Text>
                      <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
                    </react_native_1.TouchableOpacity>
                    {showRangeStartPicker && (react_native_1.Platform.OS === 'ios' ? (<react_native_1.Modal visible={showRangeStartPicker} transparent animationType="slide" onRequestClose={() => setShowRangeStartPicker(false)}>
                          <react_native_1.TouchableOpacity style={styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowRangeStartPicker(false)}>
                            <react_native_1.TouchableOpacity style={styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                              <react_native_1.View style={styles.datePickerModalHeader}>
                                <react_native_1.Text style={styles.datePickerModalTitle}>تاريخ البداية</react_native_1.Text>
                                <react_native_1.TouchableOpacity onPress={() => setShowRangeStartPicker(false)}>
                                  <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
                                </react_native_1.TouchableOpacity>
                              </react_native_1.View>
                              <datetimepicker_1.default value={rangeStartDate || getTodayAtMidnight()} mode="date" display="spinner" minimumDate={getTodayAtMidnight()} onChange={(_, selectedDate) => {
                    if (selectedDate) {
                        const today = getTodayAtMidnight();
                        const sel = new Date(selectedDate);
                        sel.setHours(0, 0, 0, 0);
                        if (sel >= today)
                            setRangeStartDate(selectedDate);
                    }
                }} style={styles.datePickerIOS}/>
                            </react_native_1.TouchableOpacity>
                          </react_native_1.TouchableOpacity>
                        </react_native_1.Modal>) : (<datetimepicker_1.default value={rangeStartDate || getTodayAtMidnight()} mode="date" display="default" minimumDate={getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    setShowRangeStartPicker(false);
                    if (event.type === 'set' && selectedDate) {
                        const today = getTodayAtMidnight();
                        const sel = new Date(selectedDate);
                        sel.setHours(0, 0, 0, 0);
                        if (sel >= today)
                            setRangeStartDate(selectedDate);
                    }
                }}/>))}
                  </react_native_1.View>

                  {/* End date */}
                  <react_native_1.View style={[styles.field, { alignItems: 'flex-start' }]}>
                    <react_native_1.Text style={styles.label}>تاريخ النهاية</react_native_1.Text>
                    <react_native_1.TouchableOpacity style={styles.dateButton} onPress={() => setShowRangeEndPicker(true)}>
                      <react_native_1.Text style={styles.dateButtonText}>
                        {rangeEndDate ? rangeEndDate.toLocaleDateString('en-US') : 'اختاري تاريخ النهاية'}
                      </react_native_1.Text>
                      <vector_icons_1.Ionicons name="calendar-outline" size={20} color={ACCENT}/>
                    </react_native_1.TouchableOpacity>
                    {showRangeEndPicker && (react_native_1.Platform.OS === 'ios' ? (<react_native_1.Modal visible={showRangeEndPicker} transparent animationType="slide" onRequestClose={() => setShowRangeEndPicker(false)}>
                          <react_native_1.TouchableOpacity style={styles.datePickerModalOverlay} activeOpacity={1} onPress={() => setShowRangeEndPicker(false)}>
                            <react_native_1.TouchableOpacity style={styles.datePickerModalContent} activeOpacity={1} onPress={(e) => e.stopPropagation()}>
                              <react_native_1.View style={styles.datePickerModalHeader}>
                                <react_native_1.Text style={styles.datePickerModalTitle}>تاريخ النهاية</react_native_1.Text>
                                <react_native_1.TouchableOpacity onPress={() => setShowRangeEndPicker(false)}>
                                  <vector_icons_1.Ionicons name="checkmark" size={24} color={ACCENT}/>
                                </react_native_1.TouchableOpacity>
                              </react_native_1.View>
                              <datetimepicker_1.default value={rangeEndDate || getTodayAtMidnight()} mode="date" display="spinner" minimumDate={rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0, 0, 0, 0); return s; })() : getTodayAtMidnight()} onChange={(_, selectedDate) => {
                    if (selectedDate) {
                        const minDate = rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0, 0, 0, 0); return s; })() : getTodayAtMidnight();
                        const sel = new Date(selectedDate);
                        sel.setHours(0, 0, 0, 0);
                        if (sel >= minDate)
                            setRangeEndDate(selectedDate);
                    }
                }} style={styles.datePickerIOS}/>
                            </react_native_1.TouchableOpacity>
                          </react_native_1.TouchableOpacity>
                        </react_native_1.Modal>) : (<datetimepicker_1.default value={rangeEndDate || getTodayAtMidnight()} mode="date" display="default" minimumDate={rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0, 0, 0, 0); return s; })() : getTodayAtMidnight()} onChange={(event, selectedDate) => {
                    setShowRangeEndPicker(false);
                    if (event.type === 'set' && selectedDate) {
                        const minDate = rangeStartDate ? (() => { const s = new Date(rangeStartDate); s.setHours(0, 0, 0, 0); return s; })() : getTodayAtMidnight();
                        const sel = new Date(selectedDate);
                        sel.setHours(0, 0, 0, 0);
                        if (sel >= minDate)
                            setRangeEndDate(selectedDate);
                    }
                }}/>))}
                  </react_native_1.View>
                </react_native_1.View>)}

              {/* Actions */}
              <react_native_1.View style={styles.modalActions}>
                <react_native_1.TouchableOpacity style={styles.cancelBtn} onPress={closeOffPeriodModal}>
                  <react_native_1.Text style={styles.cancelBtnText}>إلغاء</react_native_1.Text>
                </react_native_1.TouchableOpacity>
                <react_native_1.TouchableOpacity style={[
            styles.saveBtn,
            ((offPeriodType === 'single' && !singleOffDate) ||
                (offPeriodType === 'range' && (!rangeStartDate || !rangeEndDate))) &&
                styles.saveBtnDisabled,
        ]} onPress={saveOffPeriod} disabled={(offPeriodType === 'single' && !singleOffDate) ||
            (offPeriodType === 'range' && (!rangeStartDate || !rangeEndDate))}>
                  <react_native_1.Text style={styles.saveBtnText}>حفظ</react_native_1.Text>
                </react_native_1.TouchableOpacity>
              </react_native_1.View>
            </react_native_1.ScrollView>
          </react_native_1.View>
        </react_native_1.View>
      </react_native_1.Modal>
    </>);
}
// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = react_native_1.StyleSheet.create({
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
