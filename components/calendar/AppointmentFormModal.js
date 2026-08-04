"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppointmentFormModal = AppointmentFormModal;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const react_native_paper_1 = require("react-native-paper");
const vector_icons_1 = require("@expo/vector-icons");
const ui_1 = require("../../components/ui");
const calendar_styles_1 = require("./calendar-styles");
const date_fns_1 = require("date-fns");
const manualBookingHelpers_1 = require("../../lib/calendar/manualBookingHelpers");
const CustomTextInput_1 = require("../../components/ui/CustomTextInput");
function AppointmentFormModal(props) {
    const { modalVisible, setModalVisible, newEvent, setNewEvent, selectedClient, setSelectedClient, setClientPickerOpen, setShouldReopenAddModal, providerServices, employees, providerProfile, events, activeDropdown, setActiveDropdown, showDropdown, renderServiceDropdown, renderTimeDropdown, renderEmployeeDropdown, supportsBothServiceTypes, serviceRef, startRef, endRef, employeeRef, selectedServiceLabel, isSaving, handleAddEvent, isExpert, selectedEmployeeLabel, eligibleManualBookingEmployees, startTimeRef, selectedStartTimeLabel, manualBookingSlotLabels } = props;
    return (<ui_1.GlassModal visible={modalVisible} onClose={() => setModalVisible(false)} style={{ width: '90%', maxWidth: 500, maxHeight: '80%' }}>
        <react_native_1.View style={calendar_styles_1.styles.glassModalContent}>
            <react_native_1.Text style={calendar_styles_1.styles.modalTitle}>إضافة موعد</react_native_1.Text>
            <react_native_1.ScrollView style={calendar_styles_1.styles.addAppointmentFormScroll} contentContainerStyle={calendar_styles_1.styles.addAppointmentFormScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            <react_native_1.Text style={calendar_styles_1.styles.label}>الخدمة</react_native_1.Text>
            <react_native_1.View style={{ position: 'relative', marginBottom: 12 }}>
              <react_native_1.TouchableOpacity ref={serviceRef} style={[calendar_styles_1.styles.timeInput, activeDropdown === 'service' && calendar_styles_1.styles.timeInputActive]} onPress={() => showDropdown('service', serviceRef)} activeOpacity={0.7}>
                <react_native_1.Text selectable={false} style={calendar_styles_1.styles.timeInputText}>
                  {selectedServiceLabel}
                </react_native_1.Text>
                <react_native_1.View style={calendar_styles_1.styles.timeInputIconDivider}>
                  <vector_icons_1.Ionicons name={activeDropdown === 'service' ? "chevron-up" : "chevron-down"} size={20} color="rgba(152, 132, 180, 0.6)"/>
                </react_native_1.View>
              </react_native_1.TouchableOpacity>
              {activeDropdown === 'service' && renderServiceDropdown((val) => {
            const selectedService = providerServices.find(s => s.id === val);
            const baseDurationMinutes = selectedService?.durationMinutes || 60;
            const serviceName = selectedService?.name || (0, manualBookingHelpers_1.getTypeName)(val);
            const numberOfPeople = newEvent.numberOfPeople || 1;
            const totalDurationMinutes = baseDurationMinutes * numberOfPeople;
            let keepEmployeeId = '';
            if (employees.length === 1) {
                keepEmployeeId = employees[0].id;
            }
            else if (selectedService && providerProfile?.team) {
                const day = new Date(newEvent.start);
                const ok = providerProfile.team.filter((m) => {
                    if (!teamMemberOffersService(toTeamMemberForBooking(m), selectedService))
                        return false;
                    if (isMemberOffOnDate(toTeamMemberForBooking(m), day))
                        return false;
                    return true;
                });
                if (newEvent.employeeId && ok.some((m) => m.id === newEvent.employeeId)) {
                    keepEmployeeId = newEvent.employeeId;
                }
            }
            let nextStart = newEvent.start;
            let nextEnd = (0, date_fns_1.addMinutes)(newEvent.start, totalDurationMinutes);
            if (keepEmployeeId && providerProfile?.team) {
                const member = providerProfile.team.find((t) => t.id === keepEmployeeId);
                if (member) {
                    const day = new Date(newEvent.start.getFullYear(), newEvent.start.getMonth(), newEvent.start.getDate());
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
                        nextEnd = (0, date_fns_1.addMinutes)(nextStart, slotDur);
                    }
                }
            }
            else if (!keepEmployeeId) {
                nextEnd = (0, date_fns_1.addMinutes)(newEvent.start, totalDurationMinutes);
            }
            setNewEvent({
                ...newEvent,
                type: val,
                serviceName,
                employeeId: keepEmployeeId,
                start: nextStart,
                end: nextEnd,
            });
            setActiveDropdown(null);
        }, () => setActiveDropdown(null), newEvent.type || '')}
            </react_native_1.View>
            {!newEvent.type ? (<react_native_1.Text style={{ color: '#888', fontFamily: 'NotoNaskhArabic_400Regular', marginBottom: 12, textAlign: 'right' }}>
                اختر الخدمة أولاً لعرض الخبيرات المتاحة والأوقات حسب جدول كل خبيرة.
              </react_native_1.Text>) : (<>
            {supportsBothServiceTypes && (<react_native_1.View style={{ marginBottom: 12 }}>
                <react_native_1.Text style={calendar_styles_1.styles.label}>مكان الخدمة</react_native_1.Text>
                <react_native_1.View style={{ flexDirection: 'row', gap: 8 }}>
                  <react_native_1.TouchableOpacity style={[
                    calendar_styles_1.styles.serviceTypeOptionBtn,
                    (newEvent.serviceType || 'location') === 'location' && calendar_styles_1.styles.serviceTypeOptionBtnActive,
                ]} onPress={() => setNewEvent((prev) => ({ ...prev, serviceType: 'location' }))} activeOpacity={0.8}>
                    <react_native_1.Text style={[
                    calendar_styles_1.styles.serviceTypeOptionText,
                    (newEvent.serviceType || 'location') === 'location' && calendar_styles_1.styles.serviceTypeOptionTextActive,
                ]}>
                      بالموقع
                    </react_native_1.Text>
                  </react_native_1.TouchableOpacity>
                  <react_native_1.TouchableOpacity style={[
                    calendar_styles_1.styles.serviceTypeOptionBtn,
                    (newEvent.serviceType || 'location') === 'home' && calendar_styles_1.styles.serviceTypeOptionBtnActive,
                ]} onPress={() => setNewEvent((prev) => ({ ...prev, serviceType: 'home' }))} activeOpacity={0.8}>
                    <react_native_1.Text style={[
                    calendar_styles_1.styles.serviceTypeOptionText,
                    (newEvent.serviceType || 'location') === 'home' && calendar_styles_1.styles.serviceTypeOptionTextActive,
                ]}>
                      في الاستوديو
                    </react_native_1.Text>
                  </react_native_1.TouchableOpacity>
                </react_native_1.View>
              </react_native_1.View>)}
            <react_native_1.Text style={calendar_styles_1.styles.label}>العميلة</react_native_1.Text>
            <react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <react_native_1.View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e9ecef' }}>
                <react_native_1.Text style={{ color: (selectedClient || newEvent.clientName) ? '#333' : '#999', fontFamily: 'NotoNaskhArabic_400Regular' }}>
                  {selectedClient?.name || newEvent.clientName || 'لم يتم اختيار عميلة'}
                </react_native_1.Text>
              </react_native_1.View>
              <react_native_1.TouchableOpacity onPress={() => {
                // iOS/React Native modal stacking can ignore opening a second modal over current one.
                // Close booking modal first, then open client picker, and reopen after selection.
                setShouldReopenAddModal(true);
                setModalVisible(false);
                setTimeout(() => setClientPickerOpen(true), 120);
            }} style={{ paddingHorizontal: 12, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: '#999', backgroundColor: 'rgba(153, 153, 153, 0.1)' }} activeOpacity={0.7}>
                <react_native_1.Text style={{ color: '#666', fontFamily: 'NotoNaskhArabic_500Medium' }}>{selectedClient ? 'تغيير' : 'اختيار'}</react_native_1.Text>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>
            <CustomTextInput_1.CustomTextInput style={[calendar_styles_1.styles.input, { marginBottom: 12 }]} placeholder="أو اكتبي اسم عميلة جديدة" value={selectedClient ? '' : (newEvent.clientName || '')} onChangeText={(text) => {
                setSelectedClient(null);
                setNewEvent((prev) => ({
                    ...prev,
                    clientId: undefined,
                    clientName: text.trim() ? text : undefined,
                }));
            }} textAlign="right"/>
            {employees.length > 1 && (<>
                <react_native_1.Text style={calendar_styles_1.styles.label}>الخبيرة</react_native_1.Text>
                <react_native_1.View style={{ position: 'relative', marginBottom: 12 }}>
                  <react_native_1.TouchableOpacity ref={employeeRef} style={[calendar_styles_1.styles.timeInput, activeDropdown === 'employee' && calendar_styles_1.styles.timeInputActive]} onPress={() => showDropdown('employee', employeeRef)} activeOpacity={0.7}>
                    <react_native_1.Text selectable={false} style={calendar_styles_1.styles.timeInputText}>
                      {selectedEmployeeLabel}
                    </react_native_1.Text>
                    <react_native_1.View style={calendar_styles_1.styles.timeInputIconDivider}>
                      <vector_icons_1.Ionicons name={activeDropdown === 'employee' ? "chevron-up" : "chevron-down"} size={20} color="rgba(152, 132, 180, 0.6)"/>
                    </react_native_1.View>
                  </react_native_1.TouchableOpacity>
                  {activeDropdown === 'employee' && renderEmployeeDropdown((val) => {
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
                    const day = new Date(newEvent.start.getFullYear(), newEvent.start.getMonth(), newEvent.start.getDate());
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
                    const newEnd = (0, date_fns_1.addMinutes)(first, slotDur);
                    setNewEvent({
                        ...newEvent,
                        employeeId: val,
                        start: first,
                        end: newEnd,
                    });
                    setActiveDropdown(null);
                }, () => setActiveDropdown(null), newEvent.employeeId, eligibleManualBookingEmployees)}
                </react_native_1.View>
              </>)}
            {eligibleManualBookingEmployees.length === 0 && (<react_native_1.Text style={{ color: '#c62828', fontSize: 13, marginBottom: 8, textAlign: 'right', fontFamily: 'NotoNaskhArabic_400Regular' }}>
                لا توجد خبيرة متاحة لهذه الخدمة في هذا اليوم (تحقق من مجموعات الخدمات أو الإجازات).
              </react_native_1.Text>)}
            <react_native_1.Text style={calendar_styles_1.styles.label}>وقت البداية</react_native_1.Text>
            <react_native_1.View style={{ position: 'relative', marginBottom: 12 }}>
              <react_native_1.TouchableOpacity ref={startTimeRef} style={[
                calendar_styles_1.styles.timeInput,
                activeDropdown === 'start' && calendar_styles_1.styles.timeInputActive,
                activeDropdown === 'start' && calendar_styles_1.styles.timeInputConnected,
                (!newEvent.type || (!newEvent.employeeId && employees.length > 1) || (manualBookingSlotLabels?.length ?? 0) === 0) && { opacity: 0.55 },
            ]} onPress={() => {
                if (!newEvent.type || (!newEvent.employeeId && employees.length > 1))
                    return;
                showDropdown('start', startTimeRef);
            }} activeOpacity={0.7} disabled={!newEvent.type || (!newEvent.employeeId && employees.length > 1) || (manualBookingSlotLabels?.length ?? 0) === 0}>
                <react_native_1.Text selectable={false} style={calendar_styles_1.styles.timeInputText}>
                  {selectedStartTimeLabel}
                </react_native_1.Text>
                <react_native_1.View style={calendar_styles_1.styles.timeInputIconDivider}>
                  <vector_icons_1.Ionicons name={activeDropdown === 'start' ? "chevron-up" : "time-outline"} size={20} color="rgba(180, 132, 132, 0.6)"/>
                </react_native_1.View>
              </react_native_1.TouchableOpacity>
              {activeDropdown === 'start' && renderTimeDropdown((val) => {
                const newStartTime = setTimeOnDate(newEvent.start, val);
                const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                const baseDurationMinutes = selectedService?.durationMinutes || 60;
                const numberOfPeople = newEvent.numberOfPeople || 1;
                const totalDurationMinutes = baseDurationMinutes * numberOfPeople;
                const newEnd = (0, date_fns_1.addMinutes)(newStartTime, totalDurationMinutes);
                setNewEvent({
                    ...newEvent,
                    start: newStartTime,
                    end: newEnd,
                });
                setActiveDropdown(null);
            }, () => setActiveDropdown(null), getTimeString(newEvent.start), true, (manualBookingSlotLabels?.length ?? 0) > 0 ? manualBookingSlotLabels : undefined)}
            </react_native_1.View>
            <react_native_1.Text style={calendar_styles_1.styles.label}>عدد الأشخاص</react_native_1.Text>
            <react_native_1.View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <react_native_1.TouchableOpacity onPress={() => {
                if (newEvent.numberOfPeople > 1) {
                    const newNumberOfPeople = newEvent.numberOfPeople - 1;
                    const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                    const baseDurationMinutes = selectedService?.durationMinutes || 60;
                    const totalDurationMinutes = baseDurationMinutes * newNumberOfPeople;
                    let nextStart = newEvent.start;
                    let nextEnd = (0, date_fns_1.addMinutes)(newEvent.start, totalDurationMinutes);
                    if (newEvent.employeeId && providerProfile?.team && selectedService) {
                        const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
                        if (member) {
                            const day = new Date(newEvent.start.getFullYear(), newEvent.start.getMonth(), newEvent.start.getDate());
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
                                nextStart = still ? newEvent.start : dates[0];
                                nextEnd = (0, date_fns_1.addMinutes)(nextStart, totalDurationMinutes);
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
            }} style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                backgroundColor: newEvent.numberOfPeople > 1 ? '#9884b4' : '#e9ecef',
                justifyContent: 'center',
                alignItems: 'center',
            }} disabled={newEvent.numberOfPeople <= 1} activeOpacity={0.7}>
                <vector_icons_1.Ionicons name="remove" size={20} color={newEvent.numberOfPeople > 1 ? '#fff' : '#999'}/>
              </react_native_1.TouchableOpacity>
              <react_native_1.View style={{
                flex: 1,
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 8,
                backgroundColor: '#ffffff',
                borderWidth: 1,
                borderColor: '#e9ecef',
                alignItems: 'center',
            }}>
                <react_native_1.Text style={{
                fontSize: 18,
                fontFamily: 'NotoNaskhArabic_600SemiBold',
                color: '#333',
            }}>
                  {newEvent.numberOfPeople}
                </react_native_1.Text>
              </react_native_1.View>
              <react_native_1.TouchableOpacity onPress={() => {
                const newNumberOfPeople = newEvent.numberOfPeople + 1;
                const selectedService = newEvent.type ? providerServices.find(s => s.id === newEvent.type) : null;
                const baseDurationMinutes = selectedService?.durationMinutes || 60;
                const totalDurationMinutes = baseDurationMinutes * newNumberOfPeople;
                let nextStart = newEvent.start;
                let nextEnd = (0, date_fns_1.addMinutes)(newEvent.start, totalDurationMinutes);
                if (newEvent.employeeId && providerProfile?.team && selectedService) {
                    const member = providerProfile.team.find((t) => t.id === newEvent.employeeId);
                    if (member) {
                        const day = new Date(newEvent.start.getFullYear(), newEvent.start.getMonth(), newEvent.start.getDate());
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
                            nextStart = still ? newEvent.start : dates[0];
                            nextEnd = (0, date_fns_1.addMinutes)(nextStart, totalDurationMinutes);
                        }
                    }
                }
                setNewEvent({
                    ...newEvent,
                    numberOfPeople: newNumberOfPeople,
                    start: nextStart,
                    end: nextEnd,
                });
            }} style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                backgroundColor: '#9884b4',
                justifyContent: 'center',
                alignItems: 'center',
            }} activeOpacity={0.7}>
                <vector_icons_1.Ionicons name="add" size={20} color="#fff"/>
              </react_native_1.TouchableOpacity>
            </react_native_1.View>
              </>)}
            <react_native_1.Text style={calendar_styles_1.styles.label}>ملاحظات</react_native_1.Text>
            <CustomTextInput_1.CustomTextInput style={[calendar_styles_1.styles.input, calendar_styles_1.styles.textArea]} placeholder="ملاحظات (اختياري)" value={newEvent.notes} onChangeText={(text) => setNewEvent({ ...newEvent, notes: text })} multiline numberOfLines={3}/>
            </react_native_1.ScrollView>
            <react_native_1.View style={calendar_styles_1.styles.modalFooter}>
              <react_native_paper_1.Button mode="outlined" onPress={() => setModalVisible(false)} style={calendar_styles_1.styles.modalButton}>إلغاء</react_native_paper_1.Button>
              <react_native_paper_1.Button mode="contained" onPress={handleAddEvent} style={[calendar_styles_1.styles.modalButton, calendar_styles_1.styles.addButton]} buttonColor="#9884b4">إضافة</react_native_paper_1.Button>
            </react_native_1.View>
        </react_native_1.View>
      </ui_1.GlassModal>);
}
