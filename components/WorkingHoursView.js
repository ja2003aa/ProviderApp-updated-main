"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = WorkingHoursView;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const validation_1 = require("../lib/validation");
const scheduleTemplateAvailability_1 = require("../lib/calendar/scheduleTemplateAvailability");
const offPeriodsHelpers_1 = require("../lib/calendar/offPeriodsHelpers");
const firestore_1 = require("firebase/firestore");
const firebase_1 = require("../lib/firebase");
const vector_icons_1 = require("@expo/vector-icons");
const AuthContext_1 = require("../context/AuthContext");
const usePermissions_1 = require("../hooks/usePermissions");
const firebase_provider_api_1 = require("../lib/provider/firebase-provider-api");
const designSystem_1 = require("../utils/designSystem");
const setupRTL_1 = require("../lib/setupRTL");
const WeeklyHoursScreen_1 = __importDefault(require("./working-hours/WeeklyHoursScreen"));
const VacationsScreen_1 = __importDefault(require("./working-hours/VacationsScreen"));
const ACCENT = designSystem_1.DesignSystem.colors.primary;
const DS = designSystem_1.DesignSystem.colors;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(152, 132, 180, 0.08)';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_LABELS = {
    sun: 'الأحد',
    mon: 'الاثنين',
    tue: 'الثلاثاء',
    wed: 'الأربعاء',
    thu: 'الخميس',
    fri: 'الجمعة',
    sat: 'السبت',
};
function WorkingHoursView({ employeeId: initialEmployeeId }) {
    const { user } = (0, AuthContext_1.useAuth)();
    const { isAdmin, isEmployee } = (0, usePermissions_1.usePermissions)();
    // للموظفة: استخدم employeeId الخاص بها فقط
    // للآدمن: يمكن اختيار أي موظفة
    const employeeIdForEmployee = user?.employeeId || user?.teamMemberId || initialEmployeeId || '1';
    const [selectedEmployeeId, setSelectedEmployeeId] = (0, react_1.useState)(isEmployee ? employeeIdForEmployee : (initialEmployeeId || '1'));
    const [isAllEmployees, setIsAllEmployees] = (0, react_1.useState)(false);
    const [activeScreen, setActiveScreen] = (0, react_1.useState)('hub');
    // Weekly mode state
    const [weekly, setWeekly] = (0, react_1.useState)({
        sun: [],
        mon: [],
        tue: [],
        wed: [],
        thu: [],
        fri: [],
        sat: [],
    });
    const [timezone, setTimezone] = (0, react_1.useState)('Asia/Riyadh');
    // Vacation (offPeriods) state — synced to Firestore team[].offPeriods
    const [offPeriods, setOffPeriods] = (0, react_1.useState)([]);
    const [showEmployeeDropdown, setShowEmployeeDropdown] = (0, react_1.useState)(false);
    const [profile, setProfile] = (0, react_1.useState)(null);
    const teamEmployees = (0, react_1.useMemo)(() => {
        return (profile?.team || []).map((m) => ({
            id: m.id,
            name: m.name || 'خبيرة',
        }));
    }, [profile?.team]);
    (0, react_1.useEffect)(() => {
        (async () => {
            try {
                const p = await firebase_provider_api_1.providerFirebaseApi.getProfile();
                setProfile(p);
            }
            catch (e) {
                console.error('Failed to load profile for working hours:', e);
            }
        })();
    }, []);
    // صاحبة الحساب: نفس معرف مستند الصالون — يُختار تلقائياً في الساعة
    (0, react_1.useEffect)(() => {
        if (isEmployee || isAllEmployees || !profile?.team?.length)
            return;
        const accountOwner = profile.team.find((m) => m.employeeRole === 'admin');
        const ownerId = accountOwner?.id || profile.id;
        if (ownerId && selectedEmployeeId !== ownerId) {
            setSelectedEmployeeId(ownerId);
        }
    }, [profile?.team, profile?.id, isEmployee, isAllEmployees]);
    // Live sync when team changes (same document as client app)
    (0, react_1.useEffect)(() => {
        const stylistDocId = user?.stylistId || user?.id;
        if (!stylistDocId)
            return;
        const ref = (0, firestore_1.doc)(firebase_1.db, 'stylists', stylistDocId);
        return (0, firestore_1.onSnapshot)(ref, (snap) => {
            if (!snap.exists())
                return;
            const team = snap.data().team || [];
            setProfile((prev) => (prev ? { ...prev, team } : { ...prev, team }));
        });
    }, [user?.stylistId, user?.id]);
    // Load weekly / offPeriods when employee selection changes
    (0, react_1.useEffect)(() => {
        if (isAllEmployees)
            return;
        const member = profile?.team?.find((t) => t.id === selectedEmployeeId);
        // Always load both to keep them in sync
        const tpl = (0, scheduleTemplateAvailability_1.scheduleTemplateToWorkingTemplate)(member?.scheduleTemplate);
        setWeekly(tpl.weekly);
        setTimezone(tpl.timezone || 'Asia/Riyadh');
        setOffPeriods(member?.offPeriods || []);
    }, [selectedEmployeeId, isAllEmployees, profile?.team]);
    // ──────── Persist helpers ────────
    const notifySaved = () => {
        if (global.onWorkingHoursSaved) {
            global.onWorkingHoursSaved();
        }
    };
    const persistTeamForEmployee = async (patch, allEmployees) => {
        const loadedProfile = profile || (await firebase_provider_api_1.providerFirebaseApi.getProfile());
        const team = [...(loadedProfile.team || [])];
        if (allEmployees) {
            if (team.length === 0) {
                team.push({ id: selectedEmployeeId || loadedProfile.id, name: loadedProfile.name || 'Owner', role: 'stylist', employeeRole: 'admin', ...patch });
            }
            else {
                for (let i = 0; i < team.length; i++) {
                    team[i] = { ...team[i], ...patch };
                    if (patch.offPeriods && patch.offPeriods.length === 0) {
                        const { offPeriods: _o, ...rest } = team[i];
                        team[i] = rest;
                    }
                    if (patch.scheduleTemplate && Object.keys(patch.scheduleTemplate).length === 0) {
                        const { scheduleTemplate: _s, ...rest } = team[i];
                        team[i] = rest;
                    }
                }
            }
        }
        else {
            let idx = team.findIndex((t) => t.id === selectedEmployeeId);
            // Auto-heal: If team is empty and she's trying to save, inject the owner!
            if (idx < 0 && team.length === 0) {
                team.push({
                    id: selectedEmployeeId || loadedProfile.id,
                    name: loadedProfile.name || 'صاحبة الحساب',
                    role: 'صاحبة الحساب',
                    employeeRole: 'admin',
                });
                idx = 0;
            }
            if (idx < 0) {
                react_native_1.Alert.alert('خطأ', 'لم يتم العثور على الخبيرة في الفريق.');
                return false;
            }
            const next = { ...team[idx], ...patch };
            if (!patch.offPeriods?.length)
                delete next.offPeriods;
            if (patch.scheduleTemplate && Object.keys(patch.scheduleTemplate).length === 0) {
                delete next.scheduleTemplate;
            }
            team[idx] = next;
        }
        await firebase_provider_api_1.providerFirebaseApi.updateProfile({ team });
        setProfile({ ...loadedProfile, team });
        notifySaved();
        return true;
    };
    // ──────── Save handlers ────────
    const onSaveWeekly = async () => {
        for (const d of DAYS) {
            if (!(0, validation_1.isValidRanges)(weekly[d] || [])) {
                react_native_1.Alert.alert('ساعات غير صالحة', `يرجى إصلاح التداخلات أو أوقات البداية/النهاية لليوم: ${DAY_LABELS[d]}`);
                return;
            }
        }
        const scheduleTemplate = (0, scheduleTemplateAvailability_1.workingWeeklyToScheduleTemplate)(weekly);
        const ok = await persistTeamForEmployee({ scheduleTemplate }, isAllEmployees);
        if (ok) {
            react_native_1.Alert.alert('تم الحفظ', isAllEmployees
                ? 'تم تحديث ساعات العمل لجميع الخبيرات.'
                : `تم تحديث ساعات العمل لـ ${teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || 'الخبيرة'}.`);
        }
    };
    const onSaveVacations = async () => {
        const ok = await persistTeamForEmployee({ offPeriods: offPeriods.length > 0 ? offPeriods : [] }, isAllEmployees);
        if (ok) {
            react_native_1.Alert.alert('تم الحفظ', 'تم تحديث الإجازات.');
        }
    };
    const handleCopyToAll = (fromDay) => {
        const base = weekly[fromDay] || [];
        const next = DAYS.reduce((acc, d) => ({ ...acc, [d]: [...base] }), {});
        setWeekly(next);
    };
    // ──────── Summaries for hub ────────
    const workingDaysCount = DAYS.filter((d) => (weekly[d] || []).length > 0).length;
    const vacationDaysCount = (0, offPeriodsHelpers_1.expandOffPeriodsToDateSet)(offPeriods).size;
    const workingDaysSummary = () => {
        const workingDays = DAYS.filter((d) => (weekly[d] || []).length > 0);
        if (workingDays.length === 0)
            return 'لم يتم تحديد ساعات العمل';
        if (workingDays.length === 7)
            return 'جميع الأيام';
        return workingDays.map((d) => DAY_LABELS[d]).join('، ');
    };
    const workingHoursSummary = () => {
        const workingDays = DAYS.filter((d) => (weekly[d] || []).length > 0);
        if (workingDays.length === 0)
            return '';
        // Check if all working days have the same hours
        const first = weekly[workingDays[0]];
        const allSame = workingDays.every((d) => {
            const ranges = weekly[d];
            if (ranges.length !== first.length)
                return false;
            return ranges.every((r, i) => r.startMins === first[i].startMins && r.endMins === first[i].endMins);
        });
        if (allSame && first.length > 0) {
            const h = (mins) => {
                const hh = Math.floor(mins / 60);
                const mm = mins % 60;
                return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
            };
            return first.map((r) => `${h(r.startMins)} - ${h(r.endMins)}`).join(' ، ');
        }
        return 'ساعات مختلفة حسب اليوم';
    };
    // ──────── Navigate between screens ────────
    const navigateTo = (screen) => {
        react_native_1.LayoutAnimation.configureNext(react_native_1.LayoutAnimation.Presets.easeInEaseOut);
        setActiveScreen(screen);
    };
    // ──────── Sub-screens ────────
    if (activeScreen === 'weekly') {
        return (<WeeklyHoursScreen_1.default weekly={weekly} timezone={timezone} onWeeklyChange={setWeekly} onSave={onSaveWeekly} onBack={() => navigateTo('hub')} onCopyToAll={handleCopyToAll}/>);
    }
    if (activeScreen === 'vacations') {
        return (<VacationsScreen_1.default offPeriods={offPeriods} onOffPeriodsChange={setOffPeriods} onSave={onSaveVacations} onBack={() => navigateTo('hub')}/>);
    }
    // ──────── Hub Screen ────────
    return (<react_native_1.ScrollView contentContainerStyle={styles.screen} style={styles.screenScroll}>
      <react_native_1.Text style={styles.screenTitle}>إعدادات التقويم</react_native_1.Text>

      {/* Employee Selector */}
      {teamEmployees.length > 1 && (<react_native_1.View style={styles.section}>
          <react_native_1.Text style={styles.sectionLabel}>اختاري الخبيرة:</react_native_1.Text>
          {isAdmin ? (<react_native_1.View style={styles.selectWrap}>
              <react_native_1.TouchableOpacity onPress={() => setShowEmployeeDropdown(!showEmployeeDropdown)} style={styles.selectTrigger}>
                <react_native_1.Text style={styles.selectTriggerText}>
                  {isAllEmployees
                    ? 'جميع الخبيرات'
                    : teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || 'اختاري الخبيرة'}
                </react_native_1.Text>
                <vector_icons_1.Ionicons name={showEmployeeDropdown ? 'chevron-up' : 'chevron-down'} size={20} color={DS.textSecondary}/>
              </react_native_1.TouchableOpacity>

              {showEmployeeDropdown && (<react_native_1.View style={styles.dropdown}>
                  <react_native_1.FlatList data={[{ id: 'all', name: 'جميع الخبيرات' }, ...teamEmployees]} keyExtractor={(item) => item.id} renderItem={({ item }) => {
                        const isSelected = item.id === 'all'
                            ? isAllEmployees
                            : !isAllEmployees && selectedEmployeeId === item.id;
                        return (<react_native_1.TouchableOpacity onPress={() => {
                                if (item.id === 'all') {
                                    setIsAllEmployees(true);
                                    setSelectedEmployeeId('');
                                }
                                else {
                                    setIsAllEmployees(false);
                                    setSelectedEmployeeId(item.id);
                                }
                                setShowEmployeeDropdown(false);
                            }} style={[styles.dropdownItem, isSelected && styles.dropdownItemSelected]}>
                          <react_native_1.Text style={[
                                styles.dropdownItemText,
                                isSelected && styles.dropdownItemTextSelected,
                            ]}>
                            {item.name}
                          </react_native_1.Text>
                          {isSelected ? (<vector_icons_1.Ionicons name="checkmark-circle" size={20} color={ACCENT}/>) : null}
                        </react_native_1.TouchableOpacity>);
                    }} nestedScrollEnabled/>
                </react_native_1.View>)}
            </react_native_1.View>) : (<react_native_1.View style={[styles.selectTrigger, styles.selectTriggerMuted]}>
              <react_native_1.Text style={styles.selectTriggerText}>
                {teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || user?.name || 'الخبيرة'}
              </react_native_1.Text>
            </react_native_1.View>)}
        </react_native_1.View>)}

      {isAdmin && showEmployeeDropdown && teamEmployees.length > 1 && (<react_native_1.TouchableWithoutFeedback onPress={() => setShowEmployeeDropdown(false)}>
          <react_native_1.View style={styles.backdrop}/>
        </react_native_1.TouchableWithoutFeedback>)}

      {/* ─── Settings Cards ─── */}

      {/* Working Hours Card */}
      <react_native_1.TouchableOpacity style={styles.hubCard} onPress={() => navigateTo('weekly')} activeOpacity={0.7}>
        <react_native_1.View style={styles.hubCardRow}>
          <react_native_1.View style={styles.hubCardIconWrap}>
            <vector_icons_1.Ionicons name="time-outline" size={22} color={ACCENT}/>
          </react_native_1.View>
          <react_native_1.View style={styles.hubCardContent}>
            <react_native_1.Text style={styles.hubCardTitle}>ساعات العمل</react_native_1.Text>
            <react_native_1.Text style={styles.hubCardSubtitle}>{workingDaysSummary()}</react_native_1.Text>
            {workingHoursSummary() ? (<react_native_1.Text style={styles.hubCardDetail}>{workingHoursSummary()}</react_native_1.Text>) : null}
          </react_native_1.View>
          <vector_icons_1.Ionicons name="chevron-back" size={20} color={DS.textTertiary}/>
        </react_native_1.View>
        {workingDaysCount > 0 && (<react_native_1.View style={styles.hubCardBadgeRow}>
            <react_native_1.View style={styles.hubCardBadge}>
              <react_native_1.Text style={styles.hubCardBadgeText}>{workingDaysCount} أيام عمل</react_native_1.Text>
            </react_native_1.View>
            <react_native_1.View style={[styles.hubCardBadge, styles.hubCardBadgeOff]}>
              <react_native_1.Text style={[styles.hubCardBadgeText, styles.hubCardBadgeTextOff]}>
                {7 - workingDaysCount} إجازة أسبوعية
              </react_native_1.Text>
            </react_native_1.View>
          </react_native_1.View>)}
      </react_native_1.TouchableOpacity>

      {/* Vacations Card */}
      <react_native_1.TouchableOpacity style={styles.hubCard} onPress={() => navigateTo('vacations')} activeOpacity={0.7}>
        <react_native_1.View style={styles.hubCardRow}>
          <react_native_1.View style={[styles.hubCardIconWrap, { backgroundColor: 'rgba(76, 175, 80, 0.08)' }]}>
            <vector_icons_1.Ionicons name="sunny-outline" size={22} color={DS.success}/>
          </react_native_1.View>
          <react_native_1.View style={styles.hubCardContent}>
            <react_native_1.Text style={styles.hubCardTitle}>الإجازات</react_native_1.Text>
            <react_native_1.Text style={styles.hubCardSubtitle}>
              {vacationDaysCount > 0
            ? `${vacationDaysCount} ${vacationDaysCount === 1 ? 'يوم' : vacationDaysCount <= 10 ? 'أيام' : 'يوم'} إجازة محدد`
            : 'لا توجد إجازات محددة'}
            </react_native_1.Text>
          </react_native_1.View>
          <vector_icons_1.Ionicons name="chevron-back" size={20} color={DS.textTertiary}/>
        </react_native_1.View>
      </react_native_1.TouchableOpacity>
    </react_native_1.ScrollView>);
}
const styles = react_native_1.StyleSheet.create({
    screenScroll: {
        flex: 1,
        backgroundColor: '#ffffff',
    },
    screen: {
        padding: 16,
        paddingBottom: 32,
        backgroundColor: '#ffffff',
        alignItems: 'stretch',
    },
    screenTitle: {
        fontSize: 22,
        fontWeight: '700',
        marginBottom: 20,
        alignSelf: 'stretch',
        color: '#241b49',
        ...setupRTL_1.Rtl.headerText,
    },
    section: {
        marginBottom: 20,
    },
    sectionLabel: {
        fontSize: 14,
        fontWeight: '500',
        marginBottom: 8,
        alignSelf: 'stretch',
        color: DS.textPrimary,
        ...setupRTL_1.Rtl.text,
    },
    selectWrap: {
        position: 'relative',
        zIndex: 1001,
    },
    selectTrigger: {
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e5e5ef',
        backgroundColor: '#fff',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    selectTriggerMuted: {
        backgroundColor: '#f3f3f8',
    },
    selectTriggerText: {
        flex: 1,
        color: DS.textPrimary,
        fontSize: 16,
        ...setupRTL_1.Rtl.text,
    },
    dropdown: {
        position: 'absolute',
        top: '100%',
        right: 0,
        left: 0,
        marginTop: 4,
        backgroundColor: '#fff',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: CARD_BORDER,
        maxHeight: 200,
        zIndex: 1000,
        shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8,
    },
    dropdownItem: {
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: CARD_BORDER,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
    },
    dropdownItemSelected: {
        backgroundColor: SUBTLE_FILL,
    },
    dropdownItemText: {
        flex: 1,
        color: DS.textPrimary,
        fontWeight: '400',
        fontSize: 16,
        ...setupRTL_1.Rtl.text,
    },
    dropdownItemTextSelected: {
        color: ACCENT,
        fontWeight: '600',
    },
    backdrop: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
    },
    /* ─── Hub Cards ─── */
    hubCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: CARD_BORDER,
        padding: 16,
        marginBottom: 12,
        ...designSystem_1.DesignSystem.shadows.sm,
    },
    hubCardRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    hubCardIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: SUBTLE_FILL,
        alignItems: 'center',
        justifyContent: 'center',
    },
    hubCardContent: {
        flex: 1,
    },
    hubCardTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: DS.textPrimary,
        ...setupRTL_1.Rtl.text,
    },
    hubCardSubtitle: {
        fontSize: 13,
        color: DS.textSecondary,
        marginTop: 2,
        ...setupRTL_1.Rtl.text,
    },
    hubCardDetail: {
        fontSize: 12,
        color: DS.textTertiary,
        marginTop: 2,
        ...setupRTL_1.Rtl.text,
    },
    hubCardBadgeRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f0eff7',
    },
    hubCardBadge: {
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: 8,
        backgroundColor: 'rgba(152, 132, 180, 0.1)',
    },
    hubCardBadgeText: {
        fontSize: 12,
        color: ACCENT,
        fontWeight: '500',
        ...setupRTL_1.Rtl.text,
    },
    hubCardBadgeOff: {
        backgroundColor: 'rgba(153, 153, 153, 0.1)',
    },
    hubCardBadgeTextOff: {
        color: DS.textTertiary,
    },
});
