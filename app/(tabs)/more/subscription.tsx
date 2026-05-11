import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function SubscriptionPage() {
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async () => {
    try {
      setLoading(true);
      
      // For web platform, we'll show a placeholder for now
      if (Platform.OS === 'web') {
        Alert.alert(
          'Coming Soon',
          'Tap Payments integration will be available soon. Please contact support for early access.',
          [{ text: 'OK' }]
        );
      } else {
        // For mobile platforms, show a message to use web version
        Alert.alert(
          'Web Only Feature',
          'Please visit our web app to complete your subscription. Tap Payments integration is currently available on web only.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Subscription error:', error);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Subscription</Text>
        <Text style={styles.subtitle}>Upgrade to Zaina Pro</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.planHeader}>
          <Ionicons name="star" size={24} color="#9884b4" />
          <Text style={styles.planTitle}>Zaina Pro</Text>
        </View>
        
        <Text style={styles.price}>SAR 49/month</Text>
        
        <View style={styles.features}>
          <View style={styles.feature}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.featureText}>Unlimited appointments</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.featureText}>Advanced analytics</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.featureText}>Staff management</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.featureText}>Inventory tracking</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.featureText}>Priority support</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.subscribeButton, loading && styles.subscribeButtonDisabled]}
          onPress={handleSubscribe}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="card" size={20} color="#fff" />
              <Text style={styles.subscribeButtonText}>Subscribe Now</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.secureText}>
          <Ionicons name="shield-checkmark" size={14} color="#666" />
          {' '}Secure payment powered by Tap Payments
        </Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>What's included?</Text>
        <Text style={styles.infoText}>
          Zaina Pro gives you access to all premium features including unlimited appointments, 
          detailed analytics, staff management tools, and priority customer support.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    padding: 24,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
  card: {
    margin: 24,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  planTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginLeft: 8,
  },
  price: {
    fontSize: 32,
    fontWeight: '700',
    color: '#9884b4',
    marginBottom: 24,
  },
  features: {
    marginBottom: 32,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 12,
  },
  subscribeButton: {
    backgroundColor: '#9884b4',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  subscribeButtonDisabled: {
    opacity: 0.6,
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  secureText: {
    textAlign: 'center',
    fontSize: 14,
    color: '#666',
  },
  infoCard: {
    margin: 24,
    marginTop: 0,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
}); 