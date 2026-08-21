import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  ViewStyle,
  TextStyle,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignSystem } from '../../utils/designSystem';

const SEARCH_BAR_HEIGHT = 40;

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'default' | 'search';
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
}

export function Input({
  label,
  error,
  icon,
  variant = 'default',
  containerStyle,
  inputStyle,
  ...textInputProps
}: InputProps) {
  const isSearch = variant === 'search';

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={styles.label}>{label}</Text>
      )}
      <View style={[
        styles.inputContainer,
        isSearch && styles.inputContainerSearch,
        error && styles.inputContainerError,
      ]}>
        {icon && (
          <Ionicons
            name={icon}
            size={isSearch ? 18 : 20}
            color={isSearch ? DesignSystem.colors.textTertiary : DesignSystem.colors.textSecondary}
            style={[styles.icon, isSearch && styles.searchIcon]}
          />
        )}
        <TextInput
          style={[
            styles.input,
            isSearch && styles.inputSearch,
            icon && !isSearch && styles.inputWithIcon,
            isSearch && icon && styles.inputSearchWithIcon,
            inputStyle,
          ]}
          placeholderTextColor={DesignSystem.colors.textTertiary}
          {...textInputProps}
        />
      </View>
      {error && (
        <Text style={styles.error}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: DesignSystem.spacing.base,
  },
  label: {
    fontFamily: DesignSystem.typography.fontFamily.semiBold,
    fontSize: DesignSystem.typography.fontSize.sm,
    color: DesignSystem.colors.textSecondary,
    marginBottom: DesignSystem.spacing.sm,
    textAlign: 'right',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: DesignSystem.colors.borderMedium,
    borderRadius: DesignSystem.borderRadius.md,
    backgroundColor: DesignSystem.colors.backgroundLight,
    paddingHorizontal: DesignSystem.spacing.md,
    paddingVertical: DesignSystem.spacing.sm,
  },
  inputContainerSearch: {
    height: SEARCH_BAR_HEIGHT,
    borderWidth: 0,
    borderRadius: SEARCH_BAR_HEIGHT / 2,
    backgroundColor: DesignSystem.colors.white,
    paddingHorizontal: 14,
    paddingVertical: 0,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
      default: {},
    }),
  },
  inputContainerError: {
    borderColor: DesignSystem.colors.error,
  },
  input: {
    flex: 1,
    fontFamily: DesignSystem.typography.fontFamily.medium,
    fontSize: DesignSystem.typography.fontSize.base,
    color: DesignSystem.colors.textPrimary,
    textAlign: 'right',
    padding: 0,
  },
  inputSearch: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: DesignSystem.typography.fontSize.base,
    height: SEARCH_BAR_HEIGHT,
    lineHeight: Platform.OS === 'ios' ? 20 : undefined,
  },
  inputSearchWithIcon: {
    paddingEnd: 2,
  },
  inputWithIcon: {
    marginEnd: DesignSystem.spacing.sm,
  },
  icon: {
    marginStart: DesignSystem.spacing.xs,
  },
  searchIcon: {
    marginStart: 0,
  },
  error: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: DesignSystem.typography.fontSize.sm,
    color: DesignSystem.colors.error,
    marginTop: DesignSystem.spacing.xs,
    textAlign: 'right',
  },
});


