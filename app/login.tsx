/**
 * Login Screen - Firebase Auth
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

export default function LoginScreen() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const router = useRouter();
  const { refreshUser } = useAuth();
  
  const [email, setEmail] = useState('admin@yourdomain.com');
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('تنبيه', 'الرجاء إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }

    try {
      setLoading(true);
      await firebaseAuthApi.signIn(email.trim(), password);
      
      // Refresh user data
      await refreshUser();
      
      // Navigate to home
      router.replace('/home');
    } catch (error: any) {
      console.error('Login error:', error);
      console.error('Login error details:', {
        code: error.code,
        message: error.message,
        originalError: error.originalError,
        stack: error.stack
      });
      
      // Get a more specific error message
      let errorMessage = 'حدث خطأ أثناء تسجيل الدخول';
      
      // First, try to get error code from original error
      const errorCode = error.code || error.originalError?.code;
      
      if (errorCode) {
        // Use the error code to get a specific message
        errorMessage = firebaseAuthApi.getErrorMessage(errorCode);
      } else if (error.message && error.message !== 'حدث خطأ أثناء تسجيل الدخول') {
        // Use the error message if it's not the generic one
        errorMessage = error.message;
      } else if (error.originalError?.message) {
        // Try to get message from original error
        errorMessage = error.originalError.message;
      }
      
      console.error('Final error message:', errorMessage);
      Alert.alert('خطأ', errorMessage);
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
          {/* Logo/Header */}
          <View style={styles.header}>
            <Ionicons name="person-circle-outline" size={80} color={ACCENT} />
            <Text style={styles.title}>تسجيل الدخول</Text>
            <Text style={styles.subtitle}>سجلي الدخول للوصول إلى حسابك</Text>
          </View>

          {/* Login Form */}
          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>البريد الإلكتروني</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                style={styles.input}
                placeholder="example@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textAlign="right"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>كلمة المرور</Text>
              <View style={styles.passwordContainer}>
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color="#666"
                  />
                </TouchableOpacity>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#999"
                  secureTextEntry={!showPassword}
                  textAlign="right"
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.loginButtonText}>تسجيل الدخول</Text>
                  <Ionicons name="arrow-forward" size={20} color="#fff" />
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Info - Removed hardcoded credentials for security */}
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
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    paddingRight: 16,
    fontSize: 16,
    fontFamily: 'NotoNaskhArabic_400Regular',
    color: '#333333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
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
  loginButton: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#fff',
    fontFamily: 'NotoNaskhArabic_600SemiBold',
    fontSize: 16,
    marginLeft: 8,
  },
  info: {
    marginTop: 32,
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
  },
  infoText: {
    fontFamily: 'NotoNaskhArabic_400Regular',
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
    marginVertical: 2,
  },
});



