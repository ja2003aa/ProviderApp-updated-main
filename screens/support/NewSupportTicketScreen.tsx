import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, MoreSubpageHeader } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTabScreenBottomPadding } from '../../hooks/useTabScreenBottomPadding';
import { openSupportConversation } from '../../lib/openSupport';
import { Rtl } from '../../lib/setupRTL';
import {
  getSupportCategoryLabel,
  type SupportCategory,
} from '../../lib/supportConversationUi';
import {
  createSupportConversation,
  fetchProviderSupportContext,
} from '../../services/supportChatService';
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
  const tabBottomPadding = useTabScreenBottomPadding();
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
    } catch (error: any) {
      Alert.alert('تعذّر الإرسال', error?.message || 'حاولي مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader title="محادثة جديدة" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: tabBottomPadding }}
        >
          <View style={styles.composeCard}>
            <Text style={[styles.label, Rtl.text]}>نوع الاستفسار</Text>
            <View style={styles.categoryRow}>
              {CATEGORIES.map((item) => {
                const active = item === category;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.categoryChip, active && styles.categoryChipActive]}
                    onPress={() => setCategory(item)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        active && styles.categoryChipTextActive,
                        Rtl.text,
                      ]}
                    >
                      {getSupportCategoryLabel(item)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.label, Rtl.text]}>رسالتكِ</Text>
            <TextInput
              style={[styles.messageInput, Rtl.textInput]}
              value={message}
              onChangeText={setMessage}
              placeholder="اشرحي مشكلتكِ أو استفساركِ بالتفصيل..."
              placeholderTextColor="#999"
              multiline
              editable={!submitting}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.submitBtnText, Rtl.text]}>إرسال إلى الدعم</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
