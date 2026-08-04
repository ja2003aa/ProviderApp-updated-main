import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, ActivityIndicator, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { clientsFirebaseApi } from '../../lib/clients/firebase-clients-api';
import type { ClientProfile } from '../../lib/clients/types';
import { styles } from './calendar-styles';
import { CustomTextInput } from "../../components/ui/CustomTextInput";
import { ClientNameWithAvatar } from '../clients/ClientNameWithAvatar';


export function ClientPickerList({
  stylistId,
  onSelect,
}: {
  stylistId: string | null;
  onSelect: (id: string, name: string) => void;
}) {
  const [list, setList] = useState<ClientProfile[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const normalizeArabicDigits = useCallback((input: string) => {
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    return input.replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!stylistId) {
      setList([]);
      setLoading(false);
      setLoadError(null);
      return;
    }
    const normalizedQuery = normalizeArabicDigits(q);
    setLoading(true);
    setLoadError(null);
    clientsFirebaseApi
      .listClients(stylistId, { query: normalizedQuery })
      .then((res) => {
        if (mounted) {
          setList(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('ClientPickerList listClients:', err);
        if (mounted) {
          setList([]);
          setLoading(false);
          setLoadError('تعذر تحميل قائمة العميلات');
        }
      });
    return () => {
      mounted = false;
    };
  }, [q, stylistId, normalizeArabicDigits]);

  return (
    <View style={{ gap: 8 }}>
      <CustomTextInput
        placeholder="ابحث بالاسم أو الجوال"
        style={[styles.input, { marginBottom: 8 }]}
        textAlign="right"
        value={q}
        onChangeText={setQ}
      />
      <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={true}>
        {!stylistId ? (
          <Text style={{ textAlign: 'center', color: '#999', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            جاري تحميل بيانات الصالون…
          </Text>
        ) : loadError ? (
          <Text style={{ textAlign: 'center', color: '#c62828', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            {loadError}
          </Text>
        ) : loading ? (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#9884b4" />
          </View>
        ) : list.length === 0 ? (
          <Text style={{ textAlign: 'center', color: '#999', padding: 20, fontFamily: 'NotoNaskhArabic_400Regular' }}>
            {q ? 'لا توجد نتائج' : 'لا توجد عميلات'}
          </Text>
        ) : (
          list.map((c) => (
            <Pressable 
              key={c.id} 
              onPress={() => {
                if (c.isBlocked) {
                  Alert.alert(
                    "عميلة محظورة",
                    `${c.name} محظورة ولا يمكنها حجز مواعيد.\n\nيرجى إلغاء الحظر من صفحة العميلات أولاً.`,
                    [{ text: "حسناً" }]
                  );
                  return;
                }
                onSelect(c.id, c.name);
              }} 
              style={{ 
                paddingVertical: 14, 
                paddingHorizontal: 12, 
                borderBottomWidth: 1, 
                borderBottomColor: 'rgba(255, 255, 255, 0.06)',
                backgroundColor: c.isBlocked 
                  ? 'rgba(255, 235, 238, 0.75)' 
                  : 'rgba(255, 255, 255, 0.16)',
                opacity: c.isBlocked ? 0.9 : 1,
                borderRadius: 12,
                marginBottom: 6,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <ClientNameWithAvatar
                      name={c.name}
                      salonClientId={c.id}
                      userId={c.userId}
                      imageUri={c.avatarUrl}
                      colorIndex={c.avatarColorIndex}
                      size={32}
                      textStyle={{
                        fontSize: 16,
                        fontFamily: 'NotoNaskhArabic_500Medium',
                        color: c.isBlocked ? '#c62828' : '#333333',
                        flex: undefined,
                      }}
                      style={{ flex: 1, minWidth: 0 }}
                      numberOfLines={1}
                    />
                    {c.isBlocked && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(244, 67, 54, 0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(244, 67, 54, 0.6)' }}>
                        <Ionicons name="ban" size={14} color="#ff5252" />
                        <Text style={{ fontSize: 11, color: '#ff5252', fontFamily: 'NotoNaskhArabic_600SemiBold', marginRight: 4 }}>
                          محظورة
                        </Text>
                      </View>
                    )}
                  </View>
                  {c.phone && (
                    <Text style={{ fontSize: 12, color: '#555555', marginTop: 4, fontFamily: 'NotoNaskhArabic_400Regular' }}>
                      {c.phone}
                    </Text>
                  )}
                </View>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}
