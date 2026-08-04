"use strict";
/**
 * Design System - نظام التصميم الموحد
 *
 * هذا الملف يحتوي على جميع القيم التصميمية الموحدة للتطبيق
 * مستوحى من التصميم الحديث والنظيف
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DesignSystem = exports.Surfaces = exports.Animation = exports.CardStyles = exports.ButtonSizes = exports.BorderRadius = exports.Shadows = exports.Spacing = exports.Typography = exports.Colors = void 0;
// ==================== الألوان ====================
exports.Colors = {
    // الألوان الأساسية
    primary: '#9884b4', // البنفسجي الرئيسي
    primaryDark: '#7a6a94', // بنفسجي داكن
    primaryLight: '#b8a9c9', // بنفسجي فاتح
    primaryLighter: '#e8e0f0', // بنفسجي فاتح جداً
    // الألوان المحايدة
    white: '#ffffff',
    black: '#000000',
    backgroundLight: '#ffffff', // خلفية البطاقات
    // الألوان النصية
    textPrimary: '#333333', // نص رئيسي — رصاصي غامق
    textSecondary: '#666666', // نص ثانوي
    textTertiary: '#999999', // نص ثالثي
    textLight: '#bbbbbb', // نص فاتح
    // الألوان الوظيفية
    success: '#4caf50',
    error: '#f44336',
    warning: '#ff9800',
    info: '#2196f3',
    // الألوان للحدود
    borderLight: '#f0eff7', // حدود فاتحة
    borderMedium: '#e5e5ef', // حدود متوسطة
    borderDark: '#d0d0d0', // حدود داكنة
    // الألوان للخلفيات
    surface: '#ffffff',
    surfaceElevated: '#ffffff',
    overlay: 'rgba(0, 0, 0, 0.5)',
    // الألوان للظلال
    shadowColor: '#000000',
    /** شاشة الجدول — محايدة مثل Google Calendar (عناوين، فواصل، أيقونات) */
    calendarChrome: '#f2f2f7',
    calendarTrack: '#d0d0d0',
    calendarHairline: '#adadad',
    calendarTitle: '#333333',
    calendarSecondary: '#5f6368',
    /** خط الوقت الحالي */
    calendarNow: '#ea4335',
    /** خلفية بطاقة موعد في الجدول (نص داكن فوقها) */
    calendarEventFill: '#f3eff9',
    /** خانة الساعة خارج أوقات العمل / غير قابلة للحجز — يبقى رمادياً حتى تكون خلفية التطبيق بيضاء */
    calendarWorkingSlot: '#ffffff',
    calendarNonWorkingSlot: '#e5e5ea',
};
// ==================== الخطوط ====================
exports.Typography = {
    // العائلات
    fontFamily: {
        regular: 'NotoNaskhArabic_400Regular',
        medium: 'NotoNaskhArabic_500Medium',
        semiBold: 'NotoNaskhArabic_600SemiBold',
        bold: 'NotoNaskhArabic_700Bold',
    },
    // الأحجام
    fontSize: {
        xs: 11,
        sm: 12,
        base: 14,
        md: 16,
        lg: 18,
        xl: 20,
        '2xl': 24,
        '3xl': 26,
        '4xl': 32,
    },
    // الأوزان
    fontWeight: {
        regular: '400',
        medium: '500',
        semiBold: '600',
        bold: '700',
    },
    // ارتفاعات الأسطر
    lineHeight: {
        tight: 1.2,
        normal: 1.5,
        relaxed: 1.8,
    },
};
// ==================== المسافات ====================
exports.Spacing = {
    xs: 4,
    sm: 8,
    md: 12,
    base: 16,
    lg: 20,
    xl: 24,
    '2xl': 32,
    '3xl': 40,
    '4xl': 48,
};
// ==================== الظلال ====================
exports.Shadows = {
    // ظلال خفيفة (للبطاقات)
    sm: {
        shadowColor: exports.Colors.shadowColor,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    // ظلال متوسطة
    md: {
        shadowColor: exports.Colors.shadowColor,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 4,
    },
    // ظلال كبيرة
    lg: {
        shadowColor: exports.Colors.shadowColor,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
        elevation: 8,
    },
    // ظل بنفسجي (للأزرار)
    purple: {
        shadowColor: exports.Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 6,
    },
    // الظل الجديد الموحد للبطاقات (ضيق وخفيف)
    card: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
        elevation: 2,
    },
    // ظل النوافذ المنبثقة (أغمق وأوسع قليلاً)
    modal: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
        elevation: 8,
    },
};
// ==================== الحدود ====================
exports.BorderRadius = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 18,
    '2xl': 20,
    '3xl': 24,
    full: 9999,
};
// ==================== الأزرار ====================
exports.ButtonSizes = {
    sm: {
        paddingVertical: 8,
        paddingHorizontal: 14,
        fontSize: exports.Typography.fontSize.sm,
        borderRadius: exports.BorderRadius.md,
    },
    md: {
        paddingVertical: 12,
        paddingHorizontal: 20,
        fontSize: exports.Typography.fontSize.base,
        borderRadius: exports.BorderRadius.lg,
    },
    lg: {
        paddingVertical: 16,
        paddingHorizontal: 24,
        fontSize: exports.Typography.fontSize.md,
        borderRadius: exports.BorderRadius.xl,
    },
};
// ==================== البطاقات ====================
exports.CardStyles = {
    default: {
        backgroundColor: exports.Colors.surface,
        borderRadius: exports.BorderRadius.xl,
        borderWidth: 1,
        borderColor: exports.Colors.borderLight,
        padding: exports.Spacing.base,
    },
    elevated: {
        backgroundColor: exports.Colors.surfaceElevated,
        borderRadius: exports.BorderRadius.xl,
        borderWidth: 0,
        padding: exports.Spacing.base,
    },
};
// ==================== الأنيميشن ====================
exports.Animation = {
    duration: {
        fast: 150,
        normal: 250,
        slow: 350,
    },
    easing: {
        easeIn: 'ease-in',
        easeOut: 'ease-out',
        easeInOut: 'ease-in-out',
    },
};
// ==================== أسطح مسطّحة (بديل الأنماط السابقة) ====================
exports.Surfaces = {
    /** أيقونات شريط أدوات مسطّحة (مثل Google Calendar) */
    iconButton: {
        backgroundColor: 'transparent',
    },
    listHeader: {
        backgroundColor: exports.Colors.screenGrouped,
    },
    appointmentCard: {
        backgroundColor: exports.Colors.calendarChrome,
        borderRadius: exports.BorderRadius.md,
        borderWidth: 1,
        borderColor: exports.Colors.calendarHairline,
    },
};
// ==================== التصدير الموحد ====================
exports.DesignSystem = {
    colors: exports.Colors,
    typography: exports.Typography,
    spacing: exports.Spacing,
    shadows: exports.Shadows,
    borderRadius: exports.BorderRadius,
    buttonSizes: exports.ButtonSizes,
    cardStyles: exports.CardStyles,
    animation: exports.Animation,
    surfaces: exports.Surfaces,
};
exports.default = exports.DesignSystem;
