import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  FlatList,
  TouchableWithoutFeedback,
} from 'react-native';
import { NavigationContainer, NavigationIndependentTree, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { providerFirebaseApi as providerApi } from '../../lib/provider/firebase-provider-api';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';
import WeeklyHoursScreen from './WeeklyHoursScreen';
import VacationsScreen from './VacationsScreen';
import { MaxBookingPeriodSettings } from '../profile/MaxBookingPeriodSettings';
import { MinBookingNoticeSettings } from '../profile/MinBookingNoticeSettings';
import { useWorkingHours } from './WorkingHoursContext';

const ACCENT = DesignSystem.colors.primary;
const DS = DesignSystem.colors;
const CARD_BORDER = '#eceaf3';
const SUBTLE_FILL = 'rgba(152, 132, 180, 0.12)';
const HUB_CHEVRON = '#8E8E93';

export type WorkingHoursStackParamList = {
  hub: undefined;
  weekly: undefined;
  vacations: undefined;
  bookingPeriod: undefined;
  minNotice: undefined;
};

const Stack = createNativeStackNavigator<WorkingHoursStackParamList>();

const stackScreenOptions = {
  headerShown: false,
  animation: 'slide_from_right' as const,
  contentStyle: { backgroundColor: '#f2f2f7' },
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
};

function WorkingHoursHubScreen() {
  const {
    tabBottomPadding,
    user,
    isAdmin,
    selectedEmployeeId,
    setSelectedEmployeeId,
    isAllEmployees,
    setIsAllEmployees,
    showEmployeeDropdown,
    setShowEmployeeDropdown,
    teamEmployees,
    workingDaysCount,
    vacationDaysCount,
    workingDaysSummary,
    workingHoursSummary,
    maxBookingSummary,
    minNoticeSummary,
  } = useWorkingHours();

  const navigation = useNavigation<NativeStackNavigationProp<WorkingHoursStackParamList>>();

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingBottom: tabBottomPadding }]}
      style={styles.screenScroll}
      showsVerticalScrollIndicator={false}
    >
      {teamEmployees.length > 1 && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>اختاري الخبيرة:</Text>
          {isAdmin ? (
            <View style={styles.selectWrap}>
              <TouchableOpacity
                onPress={() => setShowEmployeeDropdown(!showEmployeeDropdown)}
                style={[styles.selectTrigger, Rtl.rowLtr]}
              >
                <Ionicons
                  name={showEmployeeDropdown ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={DS.textSecondary}
                />
                <Text style={styles.selectTriggerText}>
                  {isAllEmployees
                    ? 'جميع الخبيرات'
                    : teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || 'اختاري الخبيرة'}
                </Text>
              </TouchableOpacity>

              {showEmployeeDropdown && (
                <View style={styles.dropdown}>
                  <FlatList
                    data={[{ id: 'all', name: 'جميع الخبيرات' }, ...teamEmployees]}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => {
                      const isSelected =
                        item.id === 'all'
                          ? isAllEmployees
                          : !isAllEmployees && selectedEmployeeId === item.id;

                      return (
                        <TouchableOpacity
                          onPress={() => {
                            if (item.id === 'all') {
                              setIsAllEmployees(true);
                              setSelectedEmployeeId('');
                            } else {
                              setIsAllEmployees(false);
                              setSelectedEmployeeId(item.id);
                            }
                            setShowEmployeeDropdown(false);
                          }}
                          style={[styles.dropdownItem, Rtl.rowLtr, isSelected && styles.dropdownItemSelected]}
                        >
                          {isSelected ? (
                            <Ionicons name="checkmark-circle" size={20} color={ACCENT} />
                          ) : (
                            <View style={styles.dropdownCheckPlaceholder} />
                          )}
                          <Text
                            style={[
                              styles.dropdownItemText,
                              isSelected && styles.dropdownItemTextSelected,
                            ]}
                          >
                            {item.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    }}
                    nestedScrollEnabled
                  />
                </View>
              )}
            </View>
          ) : (
            <View style={[styles.selectTrigger, styles.selectTriggerMuted]}>
              <Text style={styles.selectTriggerText}>
                {teamEmployees.find((e) => e.id === selectedEmployeeId)?.name || user?.name || 'الخبيرة'}
              </Text>
            </View>
          )}
        </View>
      )}

      {isAdmin && showEmployeeDropdown && teamEmployees.length > 1 && (
        <TouchableWithoutFeedback onPress={() => setShowEmployeeDropdown(false)}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>
      )}

      {isAdmin && (
        <TouchableOpacity
          style={styles.hubCard}
          onPress={() => navigation.navigate('minNotice')}
          activeOpacity={0.7}
        >
          <View style={[styles.hubCardRow, Rtl.rowLtr]}>
            <Ionicons name="chevron-back" size={20} color={HUB_CHEVRON} />
            <View style={styles.hubCardContent}>
              <Text style={styles.hubCardTitle}>أقرب موعد للحجز</Text>
              <Text style={styles.hubCardSubtitle}>{minNoticeSummary()}</Text>
            </View>
            <View style={styles.hubCardIconWrap}>
              <Ionicons name="hourglass-outline" size={22} color={ACCENT} />
            </View>
          </View>
        </TouchableOpacity>
      )}

      {isAdmin && (
        <TouchableOpacity
          style={styles.hubCard}
          onPress={() => navigation.navigate('bookingPeriod')}
          activeOpacity={0.7}
        >
          <View style={[styles.hubCardRow, Rtl.rowLtr]}>
            <Ionicons name="chevron-back" size={20} color={HUB_CHEVRON} />
            <View style={styles.hubCardContent}>
              <Text style={styles.hubCardTitle}>الفترة القصوى للحجز</Text>
              <Text style={styles.hubCardSubtitle}>{maxBookingSummary()}</Text>
            </View>
            <View style={styles.hubCardIconWrap}>
              <Ionicons name="calendar-outline" size={22} color={ACCENT} />
            </View>
          </View>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={styles.hubCard}
        onPress={() => navigation.navigate('weekly')}
        activeOpacity={0.7}
      >
        <View style={[styles.hubCardRow, Rtl.rowLtr]}>
          <Ionicons name="chevron-back" size={20} color={HUB_CHEVRON} />
          <View style={styles.hubCardContent}>
            <Text style={styles.hubCardTitle}>ساعات العمل</Text>
            <Text style={styles.hubCardSubtitle}>{workingDaysSummary()}</Text>
            {workingHoursSummary() ? (
              <Text style={styles.hubCardDetail}>{workingHoursSummary()}</Text>
            ) : null}
          </View>
          <View style={styles.hubCardIconWrap}>
            <Ionicons name="time-outline" size={22} color={ACCENT} />
          </View>
        </View>
        {workingDaysCount > 0 && (
          <View style={[styles.hubCardBadgeRow, Rtl.rowLtr]}>
            <View style={[styles.hubCardBadge, styles.hubCardBadgeOff]}>
              <Text style={[styles.hubCardBadgeText, styles.hubCardBadgeTextOff]}>
                {7 - workingDaysCount} إجازة أسبوعية
              </Text>
            </View>
            <View style={styles.hubCardBadge}>
              <Text style={styles.hubCardBadgeText}>{workingDaysCount} أيام عمل</Text>
            </View>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.hubCard}
        onPress={() => navigation.navigate('vacations')}
        activeOpacity={0.7}
      >
        <View style={[styles.hubCardRow, Rtl.rowLtr]}>
          <Ionicons name="chevron-back" size={20} color={HUB_CHEVRON} />
          <View style={styles.hubCardContent}>
            <Text style={styles.hubCardTitle}>الإجازات</Text>
            <Text style={styles.hubCardSubtitle}>
              {vacationDaysCount > 0
                ? `${vacationDaysCount} ${vacationDaysCount === 1 ? 'يوم' : vacationDaysCount <= 10 ? 'أيام' : 'يوم'} إجازة محدد`
                : 'لا توجد إجازات محددة'}
            </Text>
          </View>
          <View style={styles.hubCardIconWrap}>
            <Ionicons name="sunny-outline" size={22} color={ACCENT} />
          </View>
        </View>
      </TouchableOpacity>
    </ScrollView>
  );
}

function WorkingHoursWeeklyScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<WorkingHoursStackParamList>>();
  const { weekly, timezone, setWeekly, onSaveWeekly, handleCopyToAll } = useWorkingHours();

  return (
    <WeeklyHoursScreen
      weekly={weekly}
      timezone={timezone}
      onWeeklyChange={setWeekly}
      onSave={onSaveWeekly}
      onBack={() => navigation.goBack()}
      onCopyToAll={handleCopyToAll}
    />
  );
}

function WorkingHoursVacationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<WorkingHoursStackParamList>>();
  const { offPeriods, setOffPeriods, onSaveVacations } = useWorkingHours();

  return (
    <VacationsScreen
      offPeriods={offPeriods}
      onOffPeriodsChange={setOffPeriods}
      onSave={onSaveVacations}
      onBack={() => navigation.goBack()}
    />
  );
}

function WorkingHoursBookingPeriodScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<WorkingHoursStackParamList>>();
  const { tabBottomPadding, setProfile } = useWorkingHours();

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingBottom: tabBottomPadding }]}
      style={styles.screenScroll}
      showsVerticalScrollIndicator={false}
    >
      <MaxBookingPeriodSettings
        onBack={() => navigation.goBack()}
        onSaved={async () => {
          try {
            const p = await providerApi.getProfile();
            setProfile(p);
          } catch (e) {
            console.error('Failed to refresh profile after max booking save:', e);
          }
        }}
      />
    </ScrollView>
  );
}

function WorkingHoursMinNoticeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<WorkingHoursStackParamList>>();
  const { tabBottomPadding, setProfile } = useWorkingHours();

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingBottom: tabBottomPadding }]}
      style={styles.screenScroll}
      showsVerticalScrollIndicator={false}
    >
      <MinBookingNoticeSettings
        onBack={() => navigation.goBack()}
        onSaved={async () => {
          try {
            const p = await providerApi.getProfile();
            setProfile(p);
          } catch (e) {
            console.error('Failed to refresh profile after min notice save:', e);
          }
        }}
      />
    </ScrollView>
  );
}

function WorkingHoursStackNavigator() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="hub" component={WorkingHoursHubScreen} />
      <Stack.Screen name="weekly" component={WorkingHoursWeeklyScreen} />
      <Stack.Screen name="vacations" component={WorkingHoursVacationsScreen} />
      <Stack.Screen name="bookingPeriod" component={WorkingHoursBookingPeriodScreen} />
      <Stack.Screen name="minNotice" component={WorkingHoursMinNoticeScreen} />
    </Stack.Navigator>
  );
}

export function WorkingHoursStack() {
  return (
    <NavigationIndependentTree>
      <NavigationContainer>
        <WorkingHoursStackNavigator />
      </NavigationContainer>
    </NavigationIndependentTree>
  );
}

const styles = StyleSheet.create({
  screenScroll: {
    flex: 1,
    backgroundColor: '#f2f2f7',
  },
  screen: {
    padding: 16,
    paddingTop: 16,
    backgroundColor: '#f2f2f7',
    alignItems: 'stretch',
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
    ...Rtl.text,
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
    ...Rtl.text,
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: CARD_BORDER,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
  },
  dropdownCheckPlaceholder: {
    width: 20,
    height: 20,
  },
  dropdownItemSelected: {
    backgroundColor: SUBTLE_FILL,
  },
  dropdownItemText: {
    flex: 1,
    color: DS.textPrimary,
    fontWeight: '400',
    fontSize: 16,
    ...Rtl.text,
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
  hubCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    padding: 16,
    marginBottom: 12,
    ...DesignSystem.shadows.sm,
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
    alignSelf: 'stretch',
  },
  hubCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: DS.textPrimary,
    ...Rtl.text,
  },
  hubCardSubtitle: {
    fontSize: 13,
    color: DS.textSecondary,
    marginTop: 2,
    ...Rtl.text,
  },
  hubCardDetail: {
    fontSize: 12,
    color: DS.textTertiary,
    marginTop: 2,
    ...Rtl.text,
  },
  hubCardBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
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
    ...Rtl.text,
  },
  hubCardBadgeOff: {
    backgroundColor: 'rgba(153, 153, 153, 0.1)',
  },
  hubCardBadgeTextOff: {
    color: DS.textTertiary,
  },
});
