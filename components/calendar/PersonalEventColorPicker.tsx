import React from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { DesignSystem } from '../../utils/designSystem';
import { PERSONAL_EVENT_COLOR_OPTIONS } from '../../lib/calendar/personalEvent';

type PersonalEventColorPickerProps = {
  eventColor: string;
  onColorChange: (color: string) => void;
  style?: StyleProp<ViewStyle>;
};

export function PersonalEventColorPicker({
  eventColor,
  onColorChange,
  style,
}: PersonalEventColorPickerProps) {
  const handleSelect = (background: string) => {
    if (background.toUpperCase() === eventColor.toUpperCase()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onColorChange(background);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      bounces={false}
      contentContainerStyle={styles.swatchScrollContent}
      style={[styles.swatchScroll, style]}
    >
        {PERSONAL_EVENT_COLOR_OPTIONS.map((option) => {
          const isSelected =
            option.background.toUpperCase() === eventColor.toUpperCase();
          return (
            <TouchableOpacity
              key={option.id}
              onPress={() => handleSelect(option.background)}
              activeOpacity={0.85}
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isSelected }}
            >
              <View
                style={[
                  styles.wellOuter,
                  isSelected && styles.wellOuterSelected,
                ]}
              >
                <View
                  style={[
                    styles.wellInner,
                    {
                      backgroundColor: option.background,
                      borderColor: option.border,
                    },
                  ]}
                >
                  {isSelected ? (
                    <Ionicons name="checkmark" size={15} color={option.border} />
                  ) : null}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  swatchScroll: {
    marginTop: 0,
    flexGrow: 0,
    height: 40,
    maxHeight: 40,
  },
  swatchScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
    paddingVertical: 0,
  },
  wellOuter: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  wellOuterSelected: {
    borderColor: DesignSystem.colors.primary,
    shadowColor: DesignSystem.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 2,
  },
  wellInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
