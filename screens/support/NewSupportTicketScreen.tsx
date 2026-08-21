import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SupportPageShell } from '../../components/support/SupportPageShell';
import { useAuth } from '../../context/AuthContext';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { openSupportConversation, SUPPORT_INBOX_PATH } from '../../lib/openSupport';
import {
  getSupportCategoryLabel,
  type SupportCategory,
} from '../../lib/supportConversationUi';
import {
  createSupportConversation,
  fetchProviderSupportContext,
} from '../../services/supportChatService';
import { SUPPORT_ROW_LTR } from './supportLayout';
import { supportInboxStyles as styles } from './supportInboxStyles';

const CATEGORIES: SupportCategory[] = [
  'account',
  'booking',
  'payment',
  'technical',
  'compliance',
  'other',
];

export default function NewSupportTicketScreen() {
  const tabBottomPadding = useTabScreenBottomPadding(16);
  const { firebaseUser, user } = useAuth();
  const uid = firebaseUser?.uid || user?.id || '';

  const [category, setCategory] = useState<SupportCategory>('other');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const text = message.trim();
    if (!text) {
      Alert.alert('نص مطلوب', 'اكتبي رسالتكِ لبدء المحادثة مع الدعم.');
      return;
    }
    if (!uid) {
      Alert.alert('خطأ', 'يجب تسجيل الدخول أولاً.');
      return;
    }

    Keyboard.dismiss();
    setSubmitting(true);
    try {
      const context = await fetchProviderSupportContext(uid);
      const conversationId = await createSupportConversation({
        userId: uid,
        userName: context.userName,
        userPhone: context.userPhone,
        providerId: context.providerId,
        providerName: context.providerName,
        text,
        category,
      });
      openSupportConversation(conversationId);
    } catch (error: unknown) {
      const errMessage = error instanceof Error ? error.message : 'حاولي مرة أخرى.';
      Alert.alert('تعذّر الإرسال', errMessage);
    } finally {
      setSubmitting(false);
    }
  };

  if (!uid) {
    return (
      <SupportPageShell title="محادثة جديدة" backHref={SUPPORT_INBOX_PATH} showFab={false}>
        <View style={styles.centerBox}>
          <Text style={styles.loginText}>سجّلي الدخول لبدء محادثة مع الدعم</Text>
        </View>
      </SupportPageShell>
    );
  }

  return (
    <SupportPageShell title="محادثة جديدة" backHref={SUPPORT_INBOX_PATH} showFab={false}>
      <KeyboardAvoidingView
        style={styles.formShell}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <View style={styles.form}>
          <View style={styles.categorySection}>
            <Text style={styles.formLabel}>نوع الاستفسار</Text>
            <View style={[styles.categoryRow, SUPPORT_ROW_LTR]}>
              {CATEGORIES.map((item) => {
                const active = item === category;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.categoryChip, active && styles.categoryChipActive]}
                    onPress={() => setCategory(item)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.categoryChipText, active && styles.categoryChipTextActive]}>
                      {getSupportCategoryLabel(item)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text style={styles.formLabel}>كيف يمكننا مساعدتك؟</Text>
          <TextInput
            style={styles.formInput}
            placeholder="اكتبي سؤالك أو مشكلتك هنا..."
            placeholderTextColor="#AEAEB2"
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
            maxLength={2000}
            editable={!submitting}
          />
        </View>

        <View style={[styles.formFooter, { paddingBottom: tabBottomPadding }]}>
          <Pressable
            onPress={() => void handleSubmit()}
            disabled={!message.trim() || submitting}
            style={[
              styles.primaryButton,
              styles.submitButton,
              (!message.trim() || submitting) && styles.primaryButtonDisabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>إرسال</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SupportPageShell>
  );
}
