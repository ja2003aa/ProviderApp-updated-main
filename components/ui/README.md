# نظام التصميم الموحد - Design System

هذا المجلد يحتوي على مكونات الواجهة الموحدة للتطبيق.

## المكونات المتوفرة

### Button
زر موحد بأحجام وألوان مختلفة.

```tsx
import { Button } from '../components/ui';

<Button
  title="حفظ"
  onPress={() => {}}
  variant="primary" // primary | secondary | outline | ghost
  size="md" // sm | md | lg
  icon="checkmark"
  iconPosition="right"
  fullWidth={false}
/>
```

### Card
بطاقة موحدة مع ظلال وحدود.

```tsx
import { Card } from '../components/ui';

<Card variant="elevated" onPress={() => {}}>
  <Text>محتوى البطاقة</Text>
</Card>
```

### Input
حقل إدخال موحد مع أيقونة ورسالة خطأ.

```tsx
import { Input } from '../components/ui';

<Input
  label="الاسم"
  placeholder="أدخل الاسم"
  icon="person"
  error="هذا الحقل مطلوب"
  value={name}
  onChangeText={setName}
/>
```

### CollapsibleSection
قسم قابل للطي/التوسع.

```tsx
import { CollapsibleSection } from '../components/ui';

<CollapsibleSection
  title="العنوان"
  icon="chevron-down"
  defaultExpanded={false}
>
  <Text>المحتوى القابل للطي</Text>
</CollapsibleSection>
```

## استخدام Design System

```tsx
import { DesignSystem } from '../utils/designSystem';

// الألوان
const color = DesignSystem.colors.primary;

// الخطوط
const fontSize = DesignSystem.typography.fontSize.lg;
const fontFamily = DesignSystem.typography.fontFamily.bold;

// المسافات
const padding = DesignSystem.spacing.base;

// الظلال
const shadow = DesignSystem.shadows.md;

// الحدود
const borderRadius = DesignSystem.borderRadius.lg;
```

## الألوان المتوفرة

- `primary`: #9884b4 (البنفسجي الرئيسي)
- `primaryDark`: #7a6a94
- `primaryLight`: #b8a9c9
- `textPrimary`: #1f153b
- `textSecondary`: #666666
- `background`: #fafafa
- `white`: #ffffff

## أحجام الخطوط

- `xs`: 11
- `sm`: 12
- `base`: 14
- `md`: 16
- `lg`: 18
- `xl`: 20
- `2xl`: 24
- `3xl`: 26

## المسافات

- `xs`: 4
- `sm`: 8
- `md`: 12
- `base`: 16
- `lg`: 20
- `xl`: 24
- `2xl`: 32


