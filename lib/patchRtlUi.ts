import { StyleSheet, Text, TextInput } from 'react-native';

const RTL_TEXT = {
  textAlign: 'right' as const,
  writingDirection: 'rtl' as const,
};

function isTextLikeStyle(style: Record<string, unknown>): boolean {
  if (style.textAlign != null || style.writingDirection != null) {
    return false;
  }

  return (
    'fontSize' in style ||
    'fontFamily' in style ||
    'fontWeight' in style ||
    'lineHeight' in style ||
    'letterSpacing' in style ||
    ('color' in style && !('backgroundColor' in style))
  );
}

function patchStyleRecord<T extends StyleSheet.NamedStyles<T>>(styles: T): T {
  const next = {} as T;

  for (const key of Object.keys(styles) as Array<keyof T>) {
    const rule = styles[key];

    if (rule && typeof rule === 'object' && !Array.isArray(rule) && isTextLikeStyle(rule)) {
      next[key] = { ...RTL_TEXT, ...rule } as T[keyof T];
    } else {
      next[key] = rule;
    }
  }

  return next;
}

let applied = false;

/** RTL defaults without replacing react-native exports (safe for RN 0.81+). */
export function applyRtlUiDefaults(): void {
  if (applied) return;
  applied = true;

  const originalCreate = StyleSheet.create.bind(StyleSheet);

  StyleSheet.create = <T extends StyleSheet.NamedStyles<T>>(styles: T): T =>
    originalCreate(patchStyleRecord(styles));

  const textDefaults = Text.defaultProps ?? {};
  Text.defaultProps = {
    ...textDefaults,
    style: textDefaults.style
      ? [RTL_TEXT, textDefaults.style]
      : RTL_TEXT,
  };

  const inputDefaults = TextInput.defaultProps ?? {};
  TextInput.defaultProps = {
    ...inputDefaults,
    textAlign: 'right',
    style: inputDefaults.style
      ? [RTL_TEXT, inputDefaults.style]
      : RTL_TEXT,
  };
}
