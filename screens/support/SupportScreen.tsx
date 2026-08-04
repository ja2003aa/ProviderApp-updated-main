import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, MoreSubpageHeader } from '../../components/ui';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { openSupportContact } from '../../lib/openSupport';
import { Rtl } from '../../lib/setupRTL';
import { supportStyles as styles } from './supportStyles';

type FaqItem = {
  question: string;
  answer: string;
};

type FaqCategory = {
  id: string;
  label: string;
  items: FaqItem[];
};

const SUPPORT_FOOTER =
  'إذا احتجتِ مساعدة إضافية، تواصلي مع الدعم من التطبيق.';

const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'account',
    label: 'الحساب والصالون',
    items: [
      {
        question: 'كيف أسجّل الدخول إلى حسابي؟',
        answer:
          'استخدمي رقم الجوال المسجّل في زينة. إذا نسيتِ كلمة المرور أو واجهتِ مشكلة في الدخول، تأكدي من صحة الرقم ثم أعيدي المحاولة. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أحدّث بيانات الصالون أو الخبيرة؟',
        answer:
          'من تبويب «المزيد» → «إعداد الحساب» يمكنكِ تعديل الاسم، الصور، الموقع، وطرق الدفع. احفظي التغييرات بعد كل تعديل. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أضيف موظفة وأعطيها صلاحيات؟',
        answer:
          'من «إعداد الحساب» → «الفريق» أضيفي موظفة جديدة وحددي دورها (مديرة أو موظفة). يمكنكِ لاحقاً تعديل صلاحياتها أو إيقاف حسابها. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أطلب حذف الحساب؟',
        answer:
          'تواصلي مع فريق زينة عبر الدعم الفني مع ذكر اسم الصالون ورقم الجوال. سنراجع الطلب ونؤكد الحذف خلال المدة المحددة في السياسة. ' +
          SUPPORT_FOOTER,
      },
    ],
  },
  {
    id: 'booking',
    label: 'الحجوزات',
    items: [
      {
        question: 'كيف أؤكد أو أرفض حجزاً جديداً؟',
        answer:
          'من تبويب «الجدول» اضغطي على الحجز وغيّري حالته إلى «مؤكد» أو «مرفوض». العميلة تتلقى إشعاراً بالتحديث. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف ألغي حجزاً أو أسجّل عدم حضور (no-show)؟',
        answer:
          'افتحي تفاصيل الحجز واختياري الحالة المناسبة. تأكدي من السياسة قبل الإلغاء المتأخر لأنها قد تؤثر على تقييمكِ. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أغيّر موعد حجز؟',
        answer:
          'يمكنكِ تعديل التاريخ والوقت من شاشة الحجز إذا كانت الحالة تسمح بذلك. إن لم يظهر الخيار، تواصلي مع الدعم مع رقم الحجز. ' +
          SUPPORT_FOOTER,
      },
    ],
  },
  {
    id: 'payment',
    label: 'المدفوعات والتحويلات',
    items: [
      {
        question: 'متى يصل تحويل أرباحي؟',
        answer:
          'تُحوَّل الأرباح حسب دورة التسوية المعروضة في «المحفظة». قد يستغرق وصول المبلغ لحسابكِ البنكي بضعة أيام عمل بعد التحويل. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'ماذا أفعل إذا فشل الدفع أو لم يظهر في المحفظة؟',
        answer:
          'تحققي من حالة الحجز في «المبيعات» وأن السعر النهائي مُسجَّل. إن استمرت المشكلة، أرسلي رقم الحجز وتاريخه لفريق الدعم. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أعرف نسبة العمولة والفواتير؟',
        answer:
          'تفاصيل العمولة والتسويات تظهر في «المحفظة» و«المحاسبة». للاستفسار عن فاتورة محددة، تواصلي مع الدعم مع رقم العملية. ' +
          SUPPORT_FOOTER,
      },
    ],
  },
  {
    id: 'services',
    label: 'الخدمات والملف',
    items: [
      {
        question: 'كيف أضيف خدمة جديدة؟',
        answer:
          'من «المزيد» → «الخدمات» اضغطي إضافة خدمة، أدخلي الاسم والمدة والسعر ثم احفظي. ستظهر للعميلات بعد التفعيل. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أعدّل الأسعار أو صور الملف؟',
        answer:
          'عدّلي الخدمة من قائمة الخدمات، وحدّثي الصور من «الملف الشخصي». تأكدي من حفظ كل قسم على حدة. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أضبط ساعات العمل والإجازات؟',
        answer:
          'من إعدادات الحساب يمكنكِ تحديد أوقات العمل الأسبوعية وفترات الإغلاق. الحجوزات الجديدة تلتزم بهذه الأوقات تلقائياً. ' +
          SUPPORT_FOOTER,
      },
    ],
  },
  {
    id: 'home',
    label: 'الخدمة المنزلية',
    items: [
      {
        question: 'ما الحد الأدنى لعدد العميلات في الخدمة المنزلية؟',
        answer:
          'يُعرض الحد الأدنى في إعدادات الخدمة المنزلية ضمن ملفكِ. إن لم يظهر الخيار، قد لا تكون الخدمة المنزلية مفعّلة لحسابكِ بعد. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'كيف أحدد نطاق التغطية ورسوم التوصيل؟',
        answer:
          'من إعدادات الموقع والخدمة المنزلية حددي المناطق المغطاة ورسوم التوصيل إن وُجدت. احفظي التغييرات لتنعكس على الحجوزات الجديدة. ' +
          SUPPORT_FOOTER,
      },
    ],
  },
  {
    id: 'technical',
    label: 'تقني',
    items: [
      {
        question: 'التطبيق لا يفتح أو يتوقف فجأة',
        answer:
          'حدّثي التطبيق من المتجر، أعيدي تشغيل الجهاز، وتأكدي من اتصال الإنترنت. إن استمرت المشكلة صفّي لنا نوع الجهاز وإصدار النظام. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'الإشعارات لا تصلني',
        answer:
          'من «الإعدادات» فعّلي إشعارات التطبيق، وتأكدي أن وضع عدم الإزعاج مغلق. على أندرويد تحققي من عدم تقييد التطبيق في الخلفية. ' +
          SUPPORT_FOOTER,
      },
      {
        question: 'مشكلة في الخريطة أو تحديد الموقع',
        answer:
          'اسمحي للتطبيق بالوصول للموقع من إعدادات الجهاز، ثم أعيدي فتح شاشة الموقع. إن كان العنوان غير دقيق، عدّليه يدوياً من الملف. ' +
          SUPPORT_FOOTER,
      },
    ],
  },
];

export default function SupportScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [activeCategoryId, setActiveCategoryId] = useState(FAQ_CATEGORIES[0].id);

  const activeCategory = useMemo(
    () => FAQ_CATEGORIES.find((item) => item.id === activeCategoryId) || FAQ_CATEGORIES[0],
    [activeCategoryId]
  );

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="الدعم الفني" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.introText, Rtl.text]}>
          إجابات سريعة لأكثر ما يهم مزودات زينة. للمساعدة المباشرة مع فريقنا، استخدمي زر التواصل أدناه.
        </Text>

        <View style={styles.tabRow}>
          {FAQ_CATEGORIES.map((category) => {
            const active = category.id === activeCategoryId;
            return (
              <TouchableOpacity
                key={category.id}
                style={[styles.tabChip, active && styles.tabChipActive]}
                onPress={() => setActiveCategoryId(category.id)}
                activeOpacity={0.75}
              >
                <Text style={[styles.tabChipText, active && styles.tabChipTextActive, Rtl.text]}>
                  {category.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.faqCard}>
          {activeCategory.items.map((item) => (
            <View key={item.question} style={styles.faqItem}>
              <Text style={[styles.faqQuestion, Rtl.text]}>{item.question}</Text>
              <Text style={[styles.faqAnswer, Rtl.text]}>{item.answer}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.contactBtn} onPress={openSupportContact} activeOpacity={0.85}>
          <Text style={[styles.contactBtnText, Rtl.text]}>تواصل مع الدعم</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
