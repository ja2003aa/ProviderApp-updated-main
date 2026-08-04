import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { DesignSystem } from '../../utils/designSystem';

type CalendarViewMode = 'day' | 'week' | 'month';
type CalendarType = 'gregorian' | 'hijri';
type HoursMode = 'schedule' | 'hours';
type SubmenuId = 'view' | 'calendar';

type Props = {
  mode: CalendarViewMode;
  onSelectMode: (mode: CalendarViewMode) => void;
  calendarType: CalendarType;
  onSelectCalendarType: (type: CalendarType) => void;
  hoursMode: HoursMode;
  onSelectHoursMode: (mode: HoursMode) => void;
};

const VIEW_LABELS: Record<CalendarViewMode, string> = {
  day: 'يوم',
  week: 'أسبوع',
  month: 'شهر',
};

const MAIN_MENU_WIDTH = 196;
const SUB_MENU_WIDTH = 168;
const MENU_GAP = 6;

export function CalendarOptionsMenu({
  mode,
  onSelectMode,
  calendarType,
  onSelectCalendarType,
  hoursMode,
  onSelectHoursMode,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [activeSubmenu, setActiveSubmenu] = useState<SubmenuId | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const buttonRef = useRef<TouchableOpacity>(null);

  const openMenu = () => {
    buttonRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      setActiveSubmenu(null);
      setVisible(true);
    });
  };

  const closeMenu = () => {
    setVisible(false);
    setActiveSubmenu(null);
  };

  const runSelection = (action: () => void) => {
    void Haptics.selectionAsync();
    action();
    closeMenu();
  };

  const openSubmenu = (id: SubmenuId) => {
    void Haptics.selectionAsync();
    setActiveSubmenu(id);
  };

  const screenWidth = Dimensions.get('window').width;
  const menuTop = anchor ? anchor.y + anchor.height + MENU_GAP : 0;
  const menuLeft = anchor
    ? Math.max(
        12,
        Math.min(
          anchor.x,
          screenWidth -
            MAIN_MENU_WIDTH -
            (activeSubmenu ? SUB_MENU_WIDTH + MENU_GAP : 0) -
            12,
        ),
      )
    : 12;
  const submenuLeft = menuLeft + MAIN_MENU_WIDTH + MENU_GAP;
  const submenuFitsRight = submenuLeft + SUB_MENU_WIDTH <= screenWidth - 12;

  const renderSubmenuOption = (label: string, selected: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      style={[styles.submenuRow, selected && styles.submenuRowSelected]}
      onPress={() => runSelection(onPress)}
      activeOpacity={0.7}
    >
      <View style={styles.submenuCheckSlot}>
        {selected ? (
          <Ionicons name="checkmark" size={18} color={DesignSystem.colors.primary} />
        ) : null}
      </View>
      <Text style={[styles.submenuRowLabel, selected && styles.submenuRowLabelSelected]}>{label}</Text>
    </TouchableOpacity>
  );

  const renderMainRow = (
    label: string,
    onPress: () => void,
    options: {
      hasSubmenu?: boolean;
      active?: boolean;
      icon?: keyof typeof Ionicons.glyphMap;
    } = {},
  ) => (
    <TouchableOpacity
      style={[styles.menuRow, options.active && styles.menuRowActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={styles.menuRowLabel}>{label}</Text>
      {options.hasSubmenu ? (
        <Ionicons name="chevron-forward" size={16} color={DesignSystem.colors.calendarSecondary} />
      ) : options.icon ? (
        <Ionicons name={options.icon} size={18} color={DesignSystem.colors.calendarSecondary} />
      ) : null}
    </TouchableOpacity>
  );

  return (
    <>
      <TouchableOpacity
        ref={buttonRef}
        style={styles.trigger}
        onPress={openMenu}
        activeOpacity={0.7}
        accessibilityLabel="خيارات التقويم"
      >
        <Ionicons name="ellipsis-horizontal" size={22} color={DesignSystem.colors.calendarSecondary} />
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={closeMenu}>
        <Pressable style={styles.backdrop} onPress={closeMenu} />

        <View style={[styles.menusRow, { top: menuTop, left: menuLeft }]}>
          {!submenuFitsRight && activeSubmenu === 'view' ? (
            <View style={[styles.subPanel, { marginRight: MENU_GAP }]}>
              {(Object.keys(VIEW_LABELS) as CalendarViewMode[]).map((viewMode) =>
                renderSubmenuOption(
                  VIEW_LABELS[viewMode],
                  mode === viewMode && hoursMode === 'schedule',
                  () => {
                    onSelectMode(viewMode);
                    if (hoursMode === 'hours') {
                      onSelectHoursMode('schedule');
                    }
                  },
                ),
              )}
            </View>
          ) : null}

          {!submenuFitsRight && activeSubmenu === 'calendar' ? (
            <View style={[styles.subPanel, { marginRight: MENU_GAP }]}>
              {renderSubmenuOption('ميلادي', calendarType === 'gregorian', () => onSelectCalendarType('gregorian'))}
              {renderSubmenuOption('هجري', calendarType === 'hijri', () => onSelectCalendarType('hijri'))}
            </View>
          ) : null}

          <View style={styles.mainPanel}>
            {renderMainRow('العرض', () => openSubmenu('view'), {
              hasSubmenu: true,
              active: activeSubmenu === 'view',
            })}
            <View style={styles.menuDivider} />
            {renderMainRow('التقويم', () => openSubmenu('calendar'), {
              hasSubmenu: true,
              active: activeSubmenu === 'calendar',
            })}
            <View style={styles.menuDivider} />
            {renderMainRow(
              'الدوام',
              () => runSelection(() => onSelectHoursMode('hours')),
              { icon: 'time-outline' },
            )}
          </View>

          {submenuFitsRight && activeSubmenu === 'view' ? (
            <View style={[styles.subPanel, { marginLeft: MENU_GAP }]}>
              {(Object.keys(VIEW_LABELS) as CalendarViewMode[]).map((viewMode) =>
                renderSubmenuOption(
                  VIEW_LABELS[viewMode],
                  mode === viewMode && hoursMode === 'schedule',
                  () => {
                    onSelectMode(viewMode);
                    if (hoursMode === 'hours') {
                      onSelectHoursMode('schedule');
                    }
                  },
                ),
              )}
            </View>
          ) : null}

          {submenuFitsRight && activeSubmenu === 'calendar' ? (
            <View style={[styles.subPanel, { marginLeft: MENU_GAP }]}>
              {renderSubmenuOption('ميلادي', calendarType === 'gregorian', () => onSelectCalendarType('gregorian'))}
              {renderSubmenuOption('هجري', calendarType === 'hijri', () => onSelectCalendarType('hijri'))}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  menusRow: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  mainPanel: {
    width: MAIN_MENU_WIDTH,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DesignSystem.colors.calendarHairline,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 10,
  },
  subPanel: {
    width: SUB_MENU_WIDTH,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DesignSystem.colors.calendarHairline,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 10,
    paddingVertical: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  menuRowActive: {
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
  },
  menuRowLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_500Medium',
    color: DesignSystem.colors.calendarTitle,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: DesignSystem.colors.calendarHairline,
  },
  submenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  submenuRowSelected: {
    backgroundColor: 'rgba(152, 132, 180, 0.1)',
  },
  submenuCheckSlot: {
    width: 20,
    alignItems: 'center',
  },
  submenuRowLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: DesignSystem.colors.calendarTitle,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  submenuRowLabelSelected: {
    color: DesignSystem.colors.primary,
    fontFamily: 'NotoNaskhArabic_600SemiBold',
  },
});
