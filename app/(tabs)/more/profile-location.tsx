import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LocationPicker from '../../../components/LocationPicker';
import { AccountPageShell } from '../../../components/profile/AccountPageShell';
import { accountPageStyles as styles, ACCENT } from '../../../components/profile/account-page-styles';
import { NumberStepper, SarSymbol } from '../../../components/ui';
import { ARTIST_STUDIO_LOCATION_PROFILE_LABEL } from '../../../lib/calendar/serviceLocation';
import {
  DEFAULT_HOME_SERVICE_MIN_CLIENTS,
  MAX_HOME_SERVICE_MIN_CLIENTS,
  normalizeHomeServiceMinClients,
} from '../../../lib/booking/homeServiceMinClients';
import {
  DEFAULT_TRAVEL_MIN_CLIENTS,
  MAX_TRAVEL_MIN_CLIENTS,
  normalizeTravelMinClients,
} from '../../../lib/booking/travelMinClients';
import { normalizeArabicDigits as normArDigits } from '../../../lib/arabicDigits';
import { useProviderProfileSection } from '../../../hooks/useProviderProfileSection';

const normalizeArabicDigits = normArDigits;

export default function ProfileLocationPage() {
  const { profile, loading, saving, save } = useProviderProfileSection();

  const [serviceType, setServiceType] = useState<'both' | 'location' | 'home'>('both');
  const [serviceTypeOpen, setServiceTypeOpen] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState('');
  const [homeServiceMinClients, setHomeServiceMinClients] = useState(DEFAULT_HOME_SERVICE_MIN_CLIENTS);
  const [travelMinClients, setTravelMinClients] = useState(DEFAULT_TRAVEL_MIN_CLIENTS);
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setServiceType((profile.serviceType as 'both' | 'location' | 'home') || 'both');
    setDeliveryFee(profile.deliveryFee?.toString() || '');
    setHomeServiceMinClients(
      normalizeHomeServiceMinClients(profile.homeServiceMinClients, DEFAULT_HOME_SERVICE_MIN_CLIENTS)
    );
    setTravelMinClients(
      normalizeTravelMinClients(profile.travelMinClients, DEFAULT_TRAVEL_MIN_CLIENTS)
    );
    setAddress(profile.address || '');
    setCoords(profile.coords || null);
  }, [profile]);

  const handleSave = async () => {
    await save({
      serviceType,
      deliveryFee:
        (serviceType === 'home' || serviceType === 'both') && deliveryFee.trim()
          ? (() => {
              const parsed = parseFloat(normalizeArabicDigits(deliveryFee));
              return isNaN(parsed) ? null : parsed;
            })()
          : null,
      homeServiceMinClients:
        serviceType === 'home' || serviceType === 'both'
          ? normalizeHomeServiceMinClients(homeServiceMinClients)
          : null,
      travelMinClients:
        serviceType === 'home' || serviceType === 'both'
          ? normalizeTravelMinClients(travelMinClients)
          : null,
      address: address.trim() || null,
      coords: coords || null,
    });
  };

  return (
    <>
      <AccountPageShell
        title="الموقع والخدمة"
        loading={loading}
        saving={saving}
        onSave={handleSave}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>نوع الخدمة والموقع</Text>

          <View style={styles.field}>
            <Text style={styles.label}>نوع الخدمة</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setServiceTypeOpen((open) => !open)}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownValue}>
                {serviceType === 'both'
                  ? 'كلاهما'
                  : serviceType === 'location'
                    ? ARTIST_STUDIO_LOCATION_PROFILE_LABEL.replace(' (location)', '')
                    : 'منزلي'}
              </Text>
              <Ionicons name="chevron-down" size={18} color="#666" />
            </TouchableOpacity>
            {serviceTypeOpen && (
              <View style={styles.inlineDropdown}>
                {[
                  { value: 'both' as const, label: 'كلاهما' },
                  { value: 'location' as const, label: ARTIST_STUDIO_LOCATION_PROFILE_LABEL.replace(' (location)', '') },
                  { value: 'home' as const, label: 'منزلي' },
                ].map((opt, index) => {
                  const isSelected = serviceType === opt.value;
                  return (
                    <View key={opt.value}>
                      <TouchableOpacity
                        style={styles.dropdownOption}
                        onPress={() => {
                          setServiceType(opt.value);
                          if (opt.value === 'location') setDeliveryFee('');
                          setServiceTypeOpen(false);
                        }}
                      >
                        <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                          {isSelected ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
                        </View>
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected && styles.dropdownOptionTextSelected,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                      {index < 2 ? <View style={styles.dropdownDivider} /> : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {(serviceType === 'home' || serviceType === 'both') && (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>رسوم التوصيل لكل كيلومتر</Text>
                <TextInput
                  value={deliveryFee}
                  onChangeText={setDeliveryFee}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  style={styles.input}
                  textAlign="right"
                />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                  <SarSymbol textStyle={styles.hint} />
                  <Text style={styles.hint}>لكل كيلومتر</Text>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>الحد الأدنى لعدد العميلات (خدمة منزلية)</Text>
                <Text style={styles.hint}>
                  لا يُقبل الحجز المنزلي إلا إذا بلغ عدد العميلات في نفس الطلب هذا العدد أو أكثر.
                </Text>
                <NumberStepper
                  value={homeServiceMinClients}
                  onChange={setHomeServiceMinClients}
                  min={DEFAULT_HOME_SERVICE_MIN_CLIENTS}
                  max={MAX_HOME_SERVICE_MIN_CLIENTS}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>الحد الأدنى لعدد العميلات (حجز سفر)</Text>
                <Text style={styles.hint}>
                  لا يُقبل طلب السفر إلا إذا بلغ عدد العميلات في نفس الطلب هذا العدد أو أكثر.
                </Text>
                <NumberStepper
                  value={travelMinClients}
                  onChange={setTravelMinClients}
                  min={DEFAULT_TRAVEL_MIN_CLIENTS}
                  max={MAX_TRAVEL_MIN_CLIENTS}
                />
              </View>
            </>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>العنوان</Text>
            <Text style={styles.hint}>
              العنوان الدقيق والموقع على الخريطة يظهران فقط لعميلات لديهن حجز مؤكد في الاستوديو حتى
              انتهاء الموعد. في التصفح العام يظهر الحي فقط.
            </Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              style={styles.input}
              placeholder="العنوان الكامل"
              textAlign="right"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>الموقع على الخريطة</Text>
            <TouchableOpacity
              style={styles.locationButton}
              onPress={() => setLocationPickerVisible(true)}
            >
              <Ionicons name="map" size={20} color={ACCENT} />
              <Text style={styles.locationButtonText}>
                {coords ? 'تحديث الموقع' : 'اختاري الموقع على الخريطة'}
              </Text>
            </TouchableOpacity>
            {coords ? (
              <Text style={styles.hint}>
                {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
              </Text>
            ) : (
              <Text style={styles.hint}>حددي موقع الاستديو على الخريطة</Text>
            )}
          </View>
        </View>
      </AccountPageShell>

      <LocationPicker
        visible={locationPickerVisible}
        initialCoords={coords}
        onSelect={(selectedCoords) => setCoords(selectedCoords)}
        onClose={() => setLocationPickerVisible(false)}
      />
    </>
  );
}
