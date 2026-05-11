import React from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps, ViewStyle, TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DesignSystem } from '../../utils/designSystem';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
}

export function Input({
  label,
  error,
  icon,
  containerStyle,
  inputStyle,
  ...textInputProps
}: InputProps) {
  const { colors, typography, spacing, borderRadius } = DesignSystem;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={styles.label}>{label}</Text>
      )}
      <View style={[
        styles.inputContainer,
        error && styles.inputContainerError,
      ]}>
        {icon && (
          <Ionicons
            name={icon}
            size={20}
            color={colors.textSecondary}
            style={styles.icon}
          />
        )}
        <TextInput
          style={[
            styles.input,
            icon && styles.inputWithIcon,
            inputStyle,
          ]}
          placeholderTextColor={colors.textTertiary}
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
  inputWithIcon: {
    marginRight: DesignSystem.spacing.sm,
  },
  icon: {
    marginLeft: DesignSystem.spacing.sm,
  },
  error: {
    fontFamily: DesignSystem.typography.fontFamily.regular,
    fontSize: DesignSystem.typography.fontSize.sm,
    color: DesignSystem.colors.error,
    marginTop: DesignSystem.spacing.xs,
    textAlign: 'right',
  },
});


