import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WeeklyEarningsBlock from '../components/WeeklyEarningsChart';

export default function HomeScreen() {
  const thisWeekEarnings = [220, 450, 370, 300, 500, 400, 320];
  const pastWeeksEarnings = [
    [160, 400, 330, 280, 410, 370, 290],
    [190, 370, 360, 310, 420, 360, 305],
    [190, 400, 345, 300, 460, 370, 315],
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.greeting}>Welcome back, Aisha</Text>

        {/* Today’s Appointments */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Today’s Appointments</Text>
          <Text style={styles.placeholder}>- 2:00 PM – Rania (Makeup)</Text>
          <Text style={styles.placeholder}>- 5:00 PM – Noor (Hair)</Text>
        </View>

        {/* Combined Earnings block (info + chart) */}
        <WeeklyEarningsBlock
          thisWeekEarnings={thisWeekEarnings}
          pastWeeksEarnings={pastWeeksEarnings}
        />

        {/* Client Summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Your Clients</Text>
          <Text style={styles.placeholder}>3 new clients this week</Text>
          <Text style={styles.placeholder}>Average rating: ★ 4.9</Text>
        </View>

        {/* Next 7 Days */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Coming Up</Text>
          <Text style={styles.placeholder}>Sat: 1 appt</Text>
          <Text style={styles.placeholder}>Sun: 3 appts</Text>
          <Text style={styles.placeholder}>Mon: Free</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 80,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000000ff',
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#ffffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: '#333',
  },
  placeholder: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
});
