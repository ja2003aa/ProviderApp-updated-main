import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SupportPageShell } from '../../components/support/SupportPageShell';
import { SUPPORT_FAB_CLEARANCE } from '../../components/support/SupportFloatingButton';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { Rtl } from '../../lib/setupRTL';
import { openSupportInbox } from '../../lib/openSupport';
import { SUPPORT_CHEVRON, SUPPORT_ROW_LTR, formatSupportStepArrows } from './supportLayout';
import { supportStyles as styles } from './supportStyles';

type FaqItem = {
  id: string;
  title: string;
  description: string;
  solution: string;
};

type FaqCategory = {
  id: string;
  label: string;
  items: FaqItem[];
};

const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'account',
    label: 'الحساب',
    items: [
      {
        id: 'login',
        title: 'تسجيل الدخول',
        description: 'كيف أسجّل الدخول إلى حسابي؟',
        solution:
          'استخدمي رقم الجوال المسجّل في زينة. إذا نسيتِ كلمة المرور أو واجهتِ مشكلة في الدخول، تأكدي من صحة الرقم ثم أعيدي المحاولة.',
      },
      {
        id: 'profile-update',
        title: 'تحديث بيانات الصالون',
        description: 'كيف أحدّث بيانات الصالون أو الخبيرة؟',
        solution:
          'من تبويب «المزيد» → «إعداد الحساب» يمكنكِ تعديل الاسم، الصور، الموقع، وطرق الدفع. احفظي التغييرات بعد كل تعديل.',
      },
      {
        id: 'staff',
        title: 'إضافة موظفة',
        description: 'كيف أضيف موظفة وأعطيها صلاحيات؟',
        solution:
          'من «إعداد الحساب» → «الفريق» أضيفي موظفة جديدة وحددي دورها (مديرة أو موظفة). يمكنكِ لاحقاً تعديل صلاحياتها أو إيقاف حسابها.',
      },
      {
        id: 'delete-account',
        title: 'حذف الحساب',
        description: 'كيف أطلب حذف الحساب؟',
        solution:
          'تواصلي مع فريق زينة عبر الدعم الفني مع ذكر اسم الصالون ورقم الجوال. سنراجع الطلب ونؤكد الحذف خلال المدة المحددة في السياسة.',
      },
    ],
  },
  {
    id: 'booking',
    label: 'الحجوزات',
    items: [
      {
        id: 'confirm-booking',
        title: 'تأكيد أو رفض حجز',
        description: 'كيف أؤكد أو أرفض حجزاً جديداً؟',
        solution:
          'من تبويب «الجدول» اضغطي على الحجز وغيّري حالته إلى «مؤكد» أو «مرفوض». العميلة تتلقى إشعاراً بالتحديث.',
      },
      {
        id: 'cancel-booking',
        title: 'إلغاء حجز',
        description: 'كيف ألغي حجزاً أو أسجّل عدم حضور؟',
        solution:
          'افتحي تفاصيل الحجز واختياري الحالة المناسبة. تأكدي من السياسة قبل الإلغاء المتأخر لأنها قد تؤثر على تقييمكِ.',
      },
      {
        id: 'reschedule',
        title: 'تغيير موعد',
        description: 'كيف أغيّر موعد حجز؟',
        solution:
          'يمكنكِ تعديل التاريخ والوقت من شاشة الحجز إذا كانت الحالة تسمح بذلك. إن لم يظهر الخيار، تواصلي مع الدعم مع رقم الحجز.',
      },
    ],
  },
  {
    id: 'payment',
    label: 'المدفوعات',
    items: [
      {
        id: 'payout-timing',
        title: 'تحويل الأرباح',
        description: 'متى يصل تحويل أرباحي؟',
        solution:
          'تُحوَّل الأرباح حسب دورة التسوية المعروضة في «المحفظة». قد يستغرق وصول المبلغ لحسابكِ البنكي بضعة أيام عمل بعد التحويل.',
      },
      {
        id: 'payment-failed',
        title: 'فشل الدفع',
        description: 'ماذا أفعل إذا فشل الدفع أو لم يظهر في المحفظة؟',
        solution:
          'تحققي من حالة الحجز في «المبيعات» وأن السعر النهائي مُسجَّل. إن استمرت المشكلة، أرسلي رقم الحجز وتاريخه لفريق الدعم.',
      },
      {
        id: 'commission',
        title: 'العمولة والفواتير',
        description: 'كيف أعرف نسبة العمولة والفواتير؟',
        solution:
          'تفاصيل العمولة والتسويات تظهر في «المحفظة». للاستفسار عن فاتورة محددة، تواصلي مع الدعم مع رقم العملية.',
      },
    ],
  },
  {
    id: 'services',
    label: 'الخدمات والملف',
    items: [
      {
        id: 'add-service',
        title: 'إضافة خدمة',
        description: 'كيف أضيف خدمة جديدة؟',
        solution:
          'من «المزيد» → «الخدمات» اضغطي إضافة خدمة، أدخلي الاسم والمدة والسعر ثم احفظي. ستظهر للعميلات بعد التفعيل.',
      },
      {
        id: 'edit-prices',
        title: 'تعديل الأسعار والصور',
        description: 'كيف أعدّل الأسعار أو صور الملف؟',
        solution:
          'عدّلي الخدمة من قائمة الخدمات، وحدّثي الصور من «الملف الشخصي». تأكدي من حفظ كل قسم على حدة.',
      },
      {
        id: 'working-hours',
        title: 'ساعات العمل',
        description: 'كيف أضبط ساعات العمل والإجازات؟',
        solution:
          'من إعدادات الحساب يمكنكِ تحديد أوقات العمل الأسبوعية وفترات الإغلاق. الحجوزات الجديدة تلتزم بهذه الأوقات تلقائياً.',
      },
    ],
  },
  {
    id: 'home',
    label: 'الخدمة المنزلية',
    items: [
      {
        id: 'min-clients',
        title: 'الحد الأدنى للعميلات',
        description: 'ما الحد الأدنى لعدد العميلات في الخدمة المنزلية؟',
        solution:
          'يُعرض الحد الأدنى في إعدادات الخدمة المنزلية ضمن ملفكِ. إن لم يظهر الخيار، قد لا تكون الخدمة المنزلية مفعّلة لحسابكِ بعد.',
      },
      {
        id: 'coverage',
        title: 'نطاق التغطية',
        description: 'كيف أحدد نطاق التغطية ورسوم التوصيل؟',
        solution:
          'من إعدادات الموقع والخدمة المنزلية حددي المناطق المغطاة ورسوم التوصيل إن وُجدت. احفظي التغييرات لتنعكس على الحجوزات الجديدة.',
      },
    ],
  },
  {
    id: 'technical',
    label: 'تقني',
    items: [
      {
        id: 'app-crash',
        title: 'التطبيق لا يفتح',
        description: 'التطبيق لا يفتح أو يتوقف فجأة',
        solution:
          'حدّثي التطبيق من المتجر، أعيدي تشغيل الجهاز، وتأكدي من اتصال الإنترنت. إن استمرت المشكلة صفّي لنا نوع الجهاز وإصدار النظام.',
      },
      {
        id: 'notifications',
        title: 'الإشعارات',
        description: 'الإشعارات لا تصلني',
        solution:
          'من «الإعدادات» فعّلي إشعارات التطبيق، وتأكدي أن وضع عدم الإزعاج مغلق. على أندرويد تحققي من عدم تقييد التطبيق في الخلفية.',
      },
      {
        id: 'map',
        title: 'الخريطة والموقع',
        description: 'مشكلة في الخريطة أو تحديد الموقع',
        solution:
          'اسمحي للتطبيق بالوصول للموقع من إعدادات الجهاز، ثم أعيدي فتح شاشة الموقع. إن كان العنوان غير دقيق، عدّليه يدوياً من الملف.',
      },
    ],
  },
];

export default function SupportScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [activeCategoryId, setActiveCategoryId] = useState(FAQ_CATEGORIES[0].id);

  const activeCategory =
    FAQ_CATEGORIES.find((item) => item.id === activeCategoryId) || FAQ_CATEGORIES[0];

  const renderSupportItem = (item: FaqItem) => {
    const expanded = expandedItem === item.id;

    return (
      <View key={item.id} style={styles.supportItem}>
        <TouchableOpacity
          onPress={() => setExpandedItem(expanded ? null : item.id)}
          activeOpacity={0.75}
        >
          <View style={[styles.faqRow, SUPPORT_ROW_LTR]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.faqTitle, Rtl.text]}>{item.title}</Text>
              <Text style={[styles.faqDescription, Rtl.text]}>{item.description}</Text>
            </View>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={SUPPORT_CHEVRON}
              style={styles.faqChevron}
            />
          </View>
        </TouchableOpacity>
        {expanded ? (
          <View style={styles.expandedContent}>
            <View style={[styles.expandedRow, SUPPORT_ROW_LTR]}>
              <Text style={[styles.expandedText, Rtl.text]}>{formatSupportStepArrows(item.solution)}</Text>
              <View style={styles.faqChevronSpacer} />
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SupportPageShell title="الدعم الفني" onFabPress={openSupportInbox} fabLabel="تواصل مع الدعم">
      <View style={styles.tabContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScroll}
        >
          {FAQ_CATEGORIES.map((category) => {
            const active = category.id === activeCategoryId;
            return (
              <TouchableOpacity
                key={category.id}
                style={[styles.tab, active && styles.activeTab]}
                onPress={() => {
                  setActiveCategoryId(category.id);
                  setExpandedItem(null);
                }}
              >
                <Text style={[styles.tabText, Rtl.text, active && styles.activeTabText]}>
                  {category.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBottomPadding + SUPPORT_FAB_CLEARANCE },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.tabContent}>{activeCategory.items.map(renderSupportItem)}</View>
      </ScrollView>
    </SupportPageShell>
  );
}
