/**
 * Design System - نظام التصميم الموحد
 * 
 * هذا الملف يحتوي على جميع القيم التصميمية الموحدة للتطبيق
 * مستوحى من التصميم الحديث والنظيف
 */

// ==================== الألوان ====================
export const Colors = {
  // الألوان الأساسية
  primary: '#9884b4',        // البنفسجي الرئيسي
  primaryDark: '#7a6a94',    // بنفسجي داكن
  primaryLight: '#b8a9c9',  // بنفسجي فاتح
  primaryLighter: '#f2f2f2', // تعبئة محايدة فاتحة (كانت بنفسجية)
  
  // الألوان المحايدة
  white: '#ffffff',
  black: '#000000',
  backgroundLight: '#ffffff', // خلفية البطاقات
  /** خلفية صفحات المزيد والقوائم المتداخلة (نمط iOS grouped) */
  screenGrouped: '#f2f2f7',
  
  // الألوان النصية
  textPrimary: '#333333',    // نص رئيسي — رصاصي غامق
  textSecondary: '#666666',  // نص ثانوي
  textTertiary: '#999999',   // نص ثالثي
  textLight: '#bbbbbb',      // نص فاتح
  
  // الألوان الوظيفية
  success: '#4caf50',
  error: '#f44336',
  warning: '#ff9800',
  info: '#2196f3',
  
  // الألوان للحدود
  borderLight: '#e5e5ea',    // حدود فاتحة
  borderMedium: '#d1d1d6',   // حدود متوسطة
  borderDark: '#d0d0d0',     // حدود داكنة
  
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
  calendarEventFill: '#f2f2f2',
  /** خلفية خانة الساعة المتاحة للحجز (داخل وقت الدوام) */
  calendarWorkingSlot: '#ffffff',
  /** خانة الساعة خارج أوقات العمل / غير قابلة للحجز */
  calendarNonWorkingSlot: '#e5e5ea',
};

// ==================== الخطوط ====================
export const Typography = {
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

  /** Applied globally to Text/TextInput — use for StyleSheet parity when needed */
  textDefault: {
    textAlign: 'right' as const,
    writingDirection: 'rtl' as const,
  },
};

// ==================== المسافات ====================
export const Spacing = {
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
export const Shadows = {
  // ظلال خفيفة (للبطاقات)
  sm: {
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  
  // ظلال متوسطة
  md: {
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  
  // ظلال كبيرة
  lg: {
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  
  // ظل بنفسجي (للأزرار)
  purple: {
    shadowColor: Colors.primary,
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
export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 18,
  '2xl': 20,
  '3xl': 24,
  full: 9999,
};

// ==================== الأزرار ====================
export const ButtonSizes = {
  sm: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    fontSize: Typography.fontSize.sm,
    borderRadius: BorderRadius.md,
  },
  md: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    fontSize: Typography.fontSize.base,
    borderRadius: BorderRadius.lg,
  },
  lg: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    fontSize: Typography.fontSize.md,
    borderRadius: BorderRadius.xl,
  },
};

// ==================== البطاقات ====================
export const CardStyles = {
  default: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: Spacing.base,
  },
  elevated: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.xl,
    borderWidth: 0,
    padding: Spacing.base,
  },
};

// ==================== الأنيميشن ====================
export const Animation = {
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
export const Surfaces = {
  /** أيقونات شريط أدوات مسطّحة (مثل Google Calendar) */
  iconButton: {
    backgroundColor: 'transparent',
  },
  listHeader: {
    backgroundColor: Colors.screenGrouped,
  },
  appointmentCard: {
    backgroundColor: Colors.calendarChrome,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.calendarHairline,
  },
};

// ==================== التصدير الموحد ====================
export const DesignSystem = {
  colors: Colors,
  typography: Typography,
  spacing: Spacing,
  shadows: Shadows,
  borderRadius: BorderRadius,
  buttonSizes: ButtonSizes,
  cardStyles: CardStyles,
  animation: Animation,
  surfaces: Surfaces,
};

export default DesignSystem;

