# 📚 توضيح: Collection vs Document

## الفرق بين Collection و Document

### Collection (المجموعة)
- **Collection** = جدول أو مجلد يحتوي على عدة documents
- مثال: `providers`, `users`, `clients`

### Document (المستند)
- **Document** = سجل واحد داخل collection
- مثال: `providers/provider_1`, `providers/provider_2`

---

## في حالتك:

### ❓ السؤال: هل لديك collection موجود باسم مختلف؟

**مثال:**
- إذا كان لديك collection اسمه `experts` أو `staff` أو `employees`
- يمكننا استخدامه بدلاً من إنشاء `providers` جديد

---

## الخيارات:

### الخيار 1: استخدام Collection موجود
إذا كان لديك collection موجود (مثل `experts` أو `staff`):
- ✅ سنضيف documents جديدة فقط
- ✅ لن نعدل documents موجودة
- ✅ سنستخدم اسم collection الموجود

### الخيار 2: إنشاء Collection جديد
إذا لم يكن لديك collection:
- ✅ سننشئ collection جديد اسمه `providers`
- ✅ سنضيف documents جديدة

---

## ما الذي نحتاج معرفته:

**يرجى الإجابة:**
1. ما اسم collection الموجود للخبيرات/الموظفات؟
   - مثال: `experts`, `staff`, `employees`, `providers`, إلخ

2. هل تريد استخدام collection الموجود أم إنشاء جديد؟

---

## مثال:

```
Firestore Structure:
├── users (collection موجود)
│   ├── user_1 (document)
│   └── user_2 (document)
│
├── clients (collection موجود)
│   ├── client_1 (document)
│   └── client_2 (document)
│
└── experts (collection موجود - سنستخدمه)
    ├── expert_1 (document موجود - لن نعدله)
    └── expert_2 (document جديد - سنضيفه)
```

---

## بعد معرفة اسم Collection:

سأقوم بتحديث الكود لاستخدام اسم collection الموجود بدلاً من `providers`.


