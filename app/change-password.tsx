/**
 * Change Password Screen - Forced password change on first login
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from '@expo-google-fonts/noto-naskh-arabic';
import { firebaseAuthApi } from '../lib/auth/firebase-auth';
import { useAuth } from '../context/AuthContext';
import { DesignSystem } from '../utils/designSystem';

const ACCENT = DesignSystem.colors.primary;

export default function ChangePasswordScreen() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const router = useRouter();
  const { user, firebaseUser, refreshUser } = useAuth();
  
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleChangePassword = async () => {
    if (!newPassword.trim() || !confirmPassword.trim()) {
      Alert.alert('تنبيه', 'الرجاء إدخال كلمة المرور الجديدة وتأكيدها');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('تنبيه', 'كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('تنبيه', 'كلمة المرور الجديدة وتأكيدها غير متطابقين');
      return;
    }

    try {
      setLoading(true);
      await firebaseAuthApi.updateUserPassword(newPassword);
      
      // Refresh user data to update mustChangePassword flag
      await refreshUser();
      
      Alert.alert('نجح', 'تم تغيير كلمة المرور بنجاح', [
        {
          text: 'موافق',
          onPress: () => {
            // Navigate to home
            router.replace('/home');
          },
        },
      ]);
    } catch (error: any) {
      console.error('Change password error:', error);
      Alert.alert('خطأ', error.message || 'حدث خطأ أثناء تغيير كلمة المرور');
    } finally {
      setLoading(false);
    }
  };

  if (!fontsLoaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={ACCENT} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <Ionicons name="lock-closed" size={80} color={ACCENT} />
            <Text style={styles.title}>تغيير كلمة المرور</Text>
            <Text style={styles.subtitle}>
              يجب تغيير كلمة المرور قبل المتابعة
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>كلمة المرور الجديدة</Text>
              <View style={styles.passwordContainer}>
                <TouchableOpacity
                  onPress={() => setShowNewPassword(!showNewPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showNewPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color="#666"
                  />
                </TouchableOpacity>
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#999"
                  secureTextEntry={!showNewPassword}
                  textAlign="right"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              <Text style={styles.hint}>يجب أن تكون 6 أحرف على الأقل</Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>تأكيد كلمة المرور الجديدة</Text>
              <View style={styles.passwordContainer}>
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color="#666"
                  />
                </TouchableOpacity>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#999"
                  secureTextEntry={!showConfirmPassword}
                  textAlign="right"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.changeButton, loading && styles.changeButtonDisabled]}
              onPress={handleChangePassword}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.changeButtonText}>تغيير كلمة المرور</Text>
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontFamily: 'NotoNaskhArabic_700Bold',
    fontSize: 28,
    color: '#333333',
    marginTop: 16,
    textAlign: 'center',
    width: '100%',
  },
  subtitle: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    width: '100%',
  },
  form: {
    width: '100%',
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 14,
    color: '#6b5a84',
    marginBottom: 8,
    textAlign: 'right',
  },
  hint: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    textAlign: 'right',
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  passwordInput: {
    flex: 1,
    padding: 16,
    paddingRight: 16,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: '#333333',
    textAlign: 'right',
  },
  eyeIcon: {
    padding: 16,
  },
  changeButton: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  changeButtonDisabled: {
    opacity: 0.6,
  },
  changeButtonText: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    marginLeft: 8,
  },
});
