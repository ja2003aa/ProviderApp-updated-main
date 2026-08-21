# Zaina — تطبيق الخبيرات (ProviderApp)

تطبيق Expo/React Native للخبيرات والصالونات: التقويم، العملاء، المبيعات، الإعدادات.

**تطبيق العميلات:** `../my-app`

## البدء

```bash
npm install
npm start
```

## التوثيق

[`docs/README.md`](./docs/README.md) — الفهرس الكامل.

المخططات الرسمية لـ Firestore تُحدَّث في `my-app/docs/` ثم تُزامَن:

```bash
cd ../my-app && npm run sync:firestore
```

## Firebase

لا تنشر `firestore.rules` أو `firestore.indexes.json` من هذا المستودع — استخدم `my-app`:

```bash
cd ../my-app && npm run deploy:firestore
```
