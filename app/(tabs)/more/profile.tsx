import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { stylistFirebaseService } from '../../../lib/stylist/firebase-service';
import type { StylistTeamMember } from '../../../lib/stylist/types';
import { providerFirebaseApi as providerApi } from '../../../lib/provider/firebase-provider-api';
import { resolveProviderLogoUrl } from '../../../lib/provider/profileMedia';
import { normalizeArabicDigits as normArDigits } from '../../../lib/arabicDigits';
import { AppHeader, BackButton, SnapchatIcon } from '../../../components/ui';
import { AccountPageShell } from '../../../components/profile/AccountPageShell';
import { accountPageStyles as styles, ACCENT } from '../../../components/profile/account-page-styles';
import { FocusedCoverImage } from '../../../components/profile/FocusedCoverImage';
import { PortfolioPhotoAdjustModal } from '../../../components/profile/PortfolioPhotoAdjustModal';
import {
  pickImage,
  pickImageAsset,
  uploadImage,
  validateImageSize,
  formatFileSize,
} from '../../../lib/storage/image-upload';
import { useProviderProfileSection } from '../../../hooks/useProviderProfileSection';
import {
  buildSocialMediaPayload,
  extractSocialUsername,
} from '../../../lib/socialMediaLinks';
import {
  normalizePortfolioImages,
  validatePortfolioResolution,
  type PortfolioImageEntry,
} from '../../../lib/portfolio/portfolioImage';

const normalizeArabicDigits = normArDigits;
const MAX_GALLERY_IMAGES = 5;

type AdjustSession = {
  mode: 'add' | 'edit';
  localUri: string;
  editIndex?: number;
  initial?: Pick<PortfolioImageEntry, 'scale' | 'focalX' | 'focalY'>;
};

export default function ProfilePage() {
  const params = useLocalSearchParams();
  const isEmployeeMode = params.employee === 'true';
  const { user } = useAuth();
  const { isEmployee } = usePermissions();

  const { profile, loading, saving, save, reload } = useProviderProfileSection();
  const [employeeData, setEmployeeData] = useState<StylistTeamMember | null>(null);
  const [employeeLoading, setEmployeeLoading] = useState(true);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [instagramUsername, setInstagramUsername] = useState('');
  const [tiktokUsername, setTiktokUsername] = useState('');
  const [snapchatUsername, setSnapchatUsername] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [galleryImages, setGalleryImages] = useState<PortfolioImageEntry[]>([]);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [adjustSession, setAdjustSession] = useState<AdjustSession | null>(null);

  useEffect(() => {
    if ((isEmployeeMode || isEmployee) && user?.stylistId && user?.teamMemberId) {
      setEmployeeLoading(true);
      stylistFirebaseService
        .getEmployeeTeamMemberData(user.stylistId, user.teamMemberId)
        .then((employee) => {
          if (employee) {
            setEmployeeData(employee);
            setName(employee.name || '');
          }
        })
        .finally(() => setEmployeeLoading(false));
      return;
    }
    reload();
  }, [isEmployeeMode, isEmployee, user, reload]);

  useEffect(() => {
    if (!profile || isEmployeeMode || isEmployee) return;
    setName(profile.name || '');
    setPhone(profile.phone || '');
    setEmail(profile.email || '');
    setCity(profile.city || '');
    setArea(profile.area || profile.district || '');
    setInstagramUsername(
      extractSocialUsername(
        'instagram',
        profile.contact?.instagramUrl || profile.socialMedia?.instagram
      )
    );
    setTiktokUsername(
      extractSocialUsername('tiktok', profile.contact?.tiktokUrl || profile.socialMedia?.tiktok)
    );
    setSnapchatUsername(
      extractSocialUsername(
        'snapchat',
        profile.contact?.snapchatUrl || profile.socialMedia?.snapchat
      )
    );
    setLogoUrl(resolveProviderLogoUrl(profile));
    const portfolio = normalizePortfolioImages(profile.portfolioImages as any);
    if (portfolio.length > 0) {
      setGalleryImages(portfolio.slice(0, MAX_GALLERY_IMAGES));
    } else {
      const legacyImage = profile.image || profile.profileImage;
      setGalleryImages(legacyImage ? normalizePortfolioImages([legacyImage]) : []);
    }
  }, [profile, isEmployeeMode, isEmployee]);

  const persistGalleryImages = async (images: PortfolioImageEntry[]) => {
    const trimmed = normalizePortfolioImages(images).slice(0, MAX_GALLERY_IMAGES);
    setGalleryImages(trimmed);
    await providerApi.updateProfile({
      portfolioImages: trimmed,
      image: trimmed[0]?.url || null,
    } as any);
  };

  const uploadLogo = async () => {
    if (uploadingLogo) return;
    setUploadingLogo(true);
    try {
      const uri = await pickImage(true, [1, 1]);
      if (!uri) return;
      const validation = await validateImageSize(uri);
      if (!validation.valid) {
        Alert.alert(
          'حجم الصورة كبير جداً',
          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
        );
        return;
      }
      const uploadedUrl = await uploadImage(uri, 'stylists/logo');
      setLogoUrl(uploadedUrl);
      await providerApi.updateProfile({ logo: uploadedUrl });
      Alert.alert('نجح', 'تم رفع الشعار بنجاح');
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر رفع الصورة');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleAddGalleryImage = async () => {
    if (uploadingGallery || galleryImages.length >= MAX_GALLERY_IMAGES) return;
    setUploadingGallery(true);
    try {
      const asset = await pickImageAsset(false);
      if (!asset) return;

      const resolution = validatePortfolioResolution(asset.width, asset.height);
      if (!resolution.valid) {
        Alert.alert('جودة منخفضة', resolution.message || 'الصورة غير واضحة بما يكفي');
        return;
      }

      const validation = await validateImageSize(asset.uri);
      if (!validation.valid) {
        Alert.alert(
          'حجم الصورة كبير جداً',
          `حجم الصورة ${formatFileSize(validation.size)} يتجاوز الحد الأقصى ${formatFileSize(validation.maxSize)}`
        );
        return;
      }

      setAdjustSession({
        mode: 'add',
        localUri: asset.uri,
      });
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر اختيار الصورة');
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleEditGalleryImage = (index: number) => {
    const entry = galleryImages[index];
    if (!entry?.url) return;
    setAdjustSession({
      mode: 'edit',
      localUri: entry.url,
      editIndex: index,
      initial: {
        scale: entry.scale ?? 1,
        focalX: entry.focalX ?? 0.5,
        focalY: entry.focalY ?? 0.5,
      },
    });
  };

  const handleAdjustSave = async (focus: {
    scale: number;
    focalX: number;
    focalY: number;
  }) => {
    if (!adjustSession) return;
    setUploadingGallery(true);
    try {
      if (adjustSession.mode === 'add') {
        const uploadedUrl = await uploadImage(adjustSession.localUri, 'stylists/image');
        const entry: PortfolioImageEntry = {
          url: uploadedUrl,
          ...focus,
        };
        await persistGalleryImages([...galleryImages, entry]);
        Alert.alert('نجح', 'تم رفع الصورة بنجاح');
      } else if (adjustSession.mode === 'edit' && typeof adjustSession.editIndex === 'number') {
        const next = galleryImages.map((item, i) =>
          i === adjustSession.editIndex
            ? {
                ...item,
                scale: focus.scale,
                focalX: focus.focalX,
                focalY: focus.focalY,
              }
            : item
        );
        await persistGalleryImages(next);
        Alert.alert('نجح', 'تم حفظ موضع الصورة');
      }
      setAdjustSession(null);
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر حفظ الصورة');
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleRemoveGalleryImage = async (index: number) => {
    const next = galleryImages.filter((_, i) => i !== index);
    try {
      await persistGalleryImages(next);
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'تعذّر حذف الصورة');
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('تنبيه', 'الاسم والجوال مطلوبان');
      return;
    }
    const socialPayload = buildSocialMediaPayload({
      instagram: instagramUsername,
      tiktok: tiktokUsername,
      snapchat: snapchatUsername,
    });
    await save({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      city: city.trim() || null,
      area: area.trim() || null,
      contact: socialPayload.contact,
      socialMedia: socialPayload.socialMedia,
    });
  };

  if ((isEmployeeMode || isEmployee) && employeeData) {
    return (
      <SafeAreaView style={styles.container}>
        <AppHeader />
        <View style={styles.content}>
          <View style={styles.header}>
            <BackButton onPress={() => router.back()} />
            <Text style={styles.headerTitle}>معلومات الحساب</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>الملف الشخصي</Text>
            <Text style={styles.loadingText}>جاري تطوير واجهة إدارة الحساب للموظفين...</Text>
            <Text style={styles.loadingText}>الاسم: {employeeData.name}</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if ((isEmployeeMode || isEmployee) && employeeLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!profile && !loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loading}>
          <Text style={styles.loadingText}>لا يوجد ملف شخصي</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <>
      <AccountPageShell title="معلومات الحساب" loading={loading} saving={saving} onSave={handleSave}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>المعلومات الأساسية</Text>

          <View style={styles.field}>
            <Text style={styles.label}>الاسم *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              style={styles.input}
              placeholder="اسمك الكامل"
              textAlign="right"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>الجوال *</Text>
            <TextInput
              value={phone}
              onChangeText={(v) => setPhone(normalizeArabicDigits(v))}
              style={styles.input}
              placeholder="مثال: 9665XXXXXXXX"
              keyboardType="phone-pad"
              textAlign="right"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>البريد الإلكتروني</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              placeholder="example@email.com"
              keyboardType="email-address"
              textAlign="right"
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>المدينة</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                style={styles.input}
                placeholder="مثال: الرياض"
                textAlign="right"
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>الحي</Text>
              <TextInput
                value={area}
                onChangeText={setArea}
                style={styles.input}
                placeholder="مثال: الصحافة"
                textAlign="right"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>الصور</Text>

          <View style={styles.field}>
            <Text style={styles.label}>الشعار</Text>
            <View style={styles.imageUploadContainer}>
              {logoUrl ? (
                <View style={styles.modernImagePreview}>
                  <Image source={{ uri: logoUrl }} style={styles.modernImagePreviewImage} />
                  <TouchableOpacity
                    style={styles.modernImageRemoveBtn}
                    onPress={() => setLogoUrl(null)}
                  >
                    <Ionicons name="close" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.modernImagePlaceholder}
                  onPress={uploadLogo}
                  disabled={uploadingLogo}
                >
                  {uploadingLogo ? (
                    <ActivityIndicator size="large" color={ACCENT} />
                  ) : (
                    <View style={styles.modernPlaceholderContent}>
                      <Ionicons name="add-circle-outline" size={48} color={ACCENT} />
                      <Text style={styles.modernPlaceholderText}>إضافة شعار</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
              {logoUrl ? (
                <TouchableOpacity
                  style={styles.modernImageChangeBtn}
                  onPress={uploadLogo}
                  disabled={uploadingLogo}
                >
                  {uploadingLogo ? (
                    <ActivityIndicator size="small" color={ACCENT} />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={18} color={ACCENT} />
                      <Text style={styles.modernImageChangeBtnText}>تغيير الشعار</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>معرض الصور</Text>
            <Text style={styles.hint}>
              الصورة الأولى تظهر كبانر في الملف والبطاقة الرئيسية. اضغطي أي صورة لتعديل موضعها.
              {'\n'}
              {galleryImages.length}/{MAX_GALLERY_IMAGES}
            </Text>
            <View style={styles.galleryGrid}>
              {galleryImages.map((entry, index) => (
                <View key={`${entry.url}-${index}`} style={styles.galleryItem}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleEditGalleryImage(index)}
                    disabled={uploadingGallery}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <FocusedCoverImage image={entry} style={styles.galleryImage} />
                    {index === 0 ? (
                      <View
                        style={{
                          position: 'absolute',
                          bottom: 6,
                          right: 6,
                          backgroundColor: 'rgba(0,0,0,0.55)',
                          borderRadius: 8,
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                        }}
                      >
                        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>بانر</Text>
                      </View>
                    ) : null}
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 6,
                        left: 6,
                        backgroundColor: 'rgba(152,132,180,0.92)',
                        borderRadius: 8,
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                      }}
                    >
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '600' }}>تعديل</Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.galleryRemoveBtn}
                    onPress={() => handleRemoveGalleryImage(index)}
                    disabled={uploadingGallery}
                  >
                    <Ionicons name="close" size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
              {galleryImages.length < MAX_GALLERY_IMAGES && (
                <TouchableOpacity
                  style={styles.galleryAddBtn}
                  onPress={handleAddGalleryImage}
                  disabled={uploadingGallery}
                >
                  {uploadingGallery ? (
                    <ActivityIndicator size="small" color={ACCENT} />
                  ) : (
                    <View style={styles.galleryAddContent}>
                      <Ionicons name="add-circle-outline" size={32} color={ACCENT} />
                      <Text style={styles.galleryAddText}>إضافة صورة</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>وسائل التواصل الاجتماعي</Text>
          <Text style={styles.hintText}>اكتبي اسم المستخدم فقط، التطبيق يكمل الرابط تلقائياً</Text>
          <View style={styles.field}>
            <Text style={styles.label}>انستقرام</Text>
            <View style={styles.socialInputRow}>
              <Ionicons name="logo-instagram" size={22} color="#E4405F" />
              <TextInput
                value={instagramUsername}
                onChangeText={setInstagramUsername}
                style={[styles.input, styles.socialInput]}
                placeholder="username"
                placeholderTextColor="#999"
                autoCapitalize="none"
                autoCorrect={false}
                textAlign="right"
              />
            </View>
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>تيك توك</Text>
            <View style={styles.socialInputRow}>
              <Ionicons name="logo-tiktok" size={22} color="#000000" />
              <TextInput
                value={tiktokUsername}
                onChangeText={setTiktokUsername}
                style={[styles.input, styles.socialInput]}
                placeholder="username"
                placeholderTextColor="#999"
                autoCapitalize="none"
                autoCorrect={false}
                textAlign="right"
              />
            </View>
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>سناب شات</Text>
            <View style={styles.socialInputRow}>
              <SnapchatIcon size={24} />
              <TextInput
                value={snapchatUsername}
                onChangeText={setSnapchatUsername}
                style={[styles.input, styles.socialInput]}
                placeholder="username"
                placeholderTextColor="#999"
                autoCapitalize="none"
                autoCorrect={false}
                textAlign="right"
              />
            </View>
          </View>
        </View>
      </AccountPageShell>

      {adjustSession ? (
        <PortfolioPhotoAdjustModal
          visible
          imageUri={adjustSession.localUri}
          initial={adjustSession.initial}
          saving={uploadingGallery}
          onCancel={() => setAdjustSession(null)}
          onSave={handleAdjustSave}
        />
      ) : null}
    </>
  );
}
