import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../../context/AuthContext";
import { usePermissions } from "../../../hooks/usePermissions";
import { useTabScreenBottomPadding } from "../../../hooks/useTabScreenBottomPadding";
import { providerFirebaseApi as providerApi } from "../../../lib/provider/firebase-provider-api";
import { getAllServices } from "../../../lib/services/firebase-service";
import { uploadImage } from "../../../lib/storage/image-upload";
import { TeamMemberModal } from "../../../components/profile/TeamMemberModal";
import type { ProviderProfile } from "../../../lib/provider/types";
import { resolveProviderLogoUrl } from "../../../lib/provider/profileMedia";
import { AppHeader, MoreSubpageHeader, MORE_MENU_HREF, ACCOUNT_SETUP_HREF } from "../../../components/ui";
import { goBackOrReplace } from "../../../lib/navigation/goBackOrReplace";

const ACCENT = "#9884b4";
const CARD_ROW_LTR = { direction: "ltr" as const };

type TeamMember = NonNullable<ProviderProfile["team"]>[number];

export default function StaffManagementScreen() {
  const tabBottomPadding = useTabScreenBottomPadding();
  const router = useRouter();
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTeamMemberModal, setShowTeamMemberModal] = useState(false);
  const [isAddingSelf, setIsAddingSelf] = useState(false);
  const [editingTeamMember, setEditingTeamMember] = useState<TeamMember | null>(null);
  const [availableServiceGroups, setAvailableServiceGroups] = useState<string[]>([]);
  const [uploadingTeamPhoto, setUploadingTeamPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert("غير مصرح", "هذه الصفحة متاحة لصاحبة الحساب فقط.");
      router.push(MORE_MENU_HREF);
    }
  }, [isAdmin, router]);

  const loadTeam = useCallback(async () => {
    try {
      setLoading(true);
      const data = await providerApi.getProfile();
      setProfile(data);
      const loadedTeam = data.team || [];
      setTeamMembers(loadedTeam);

      try {
        const services = await getAllServices();
        const uniqueGroups = Array.from(
          new Set(services.map((s) => s.group).filter((g) => g && g.trim()))
        );
        setAvailableServiceGroups(uniqueGroups);
      } catch {
        setAvailableServiceGroups([]);
      }
    } catch (error) {
      console.error("Error loading team:", error);
      Alert.alert("خطأ", "تعذّر تحميل أعضاء الفريق.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) loadTeam();
  }, [isAdmin, loadTeam]);

  useEffect(() => {
    if (teamMembers.length === 1 && !teamMembers[0].employeeRole) {
      setTeamMembers([{ ...teamMembers[0], employeeRole: "admin" }]);
    }
  }, [teamMembers.length]);

  const persistTeam = async (updatedTeam: TeamMember[]) => {
    await providerApi.updateProfile({ team: updatedTeam });
    setTeamMembers(updatedTeam);
    setProfile((prev) => (prev ? { ...prev, team: updatedTeam } : prev));
  };

  const openAddSelf = () => {
    setEditingTeamMember(null);
    setIsAddingSelf(true);
    setShowTeamMemberModal(true);
  };

  const openEdit = (member: TeamMember) => {
    setEditingTeamMember(member);
    setIsAddingSelf(false);
    setShowTeamMemberModal(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <AppHeader />
      <MoreSubpageHeader
        title="إدارة الخبيرات"
        onBack={() => goBackOrReplace(router, ACCOUNT_SETUP_HREF)}
        leftAction={
          !teamMembers.some((m) => m.employeeRole === "admin") ? (
            <TouchableOpacity onPress={openAddSelf} style={styles.addBtn}>
              <Ionicons name="add-circle-outline" size={24} color={ACCENT} />
            </TouchableOpacity>
          ) : (
            <View style={styles.addBtnPlaceholder} />
          )
        }
      />

      {loading ? (
        <ActivityIndicator size="large" color={ACCENT} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: tabBottomPadding }}>
          <Text style={styles.hint}>
            أضيفي وعدّلي أعضاء الفريق وجداولهم من هنا.
          </Text>

          {teamMembers.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="people-outline" size={64} color="#ccc" />
              </View>
              <Text style={styles.emptyText}>لا يوجد أعضاء في الفريق</Text>
              <TouchableOpacity onPress={openAddSelf} style={styles.linkBtn}>
                <Text style={styles.linkBtnText}>إضافة صاحبة الحساب</Text>
              </TouchableOpacity>
            </View>
          ) : (
            teamMembers.map((member) => {
              const memberAvatarUri =
                member.employeeRole === "admin"
                  ? resolveProviderLogoUrl(profile) || member.photo || null
                  : member.photo || null;

              return (
              <View key={member.id} style={styles.expertCard}>
                <View style={[styles.expertRow, CARD_ROW_LTR]}>
                  <TouchableOpacity onPress={() => openEdit(member)} style={styles.editBtn}>
                    <Ionicons name="create-outline" size={20} color={ACCENT} />
                  </TouchableOpacity>

                  <View style={styles.expertInfo}>
                    <View style={[styles.nameRow, CARD_ROW_LTR]}>
                      {member.employeeRole === "admin" && (
                        <View style={styles.ownerBadge}>
                          <Text style={styles.ownerBadgeText}>صاحبة الحساب</Text>
                        </View>
                      )}
                      <Text style={styles.expertName}>{member.name}</Text>
                    </View>
                    {member.role ? (
                      <Text style={styles.expertDetail}>{member.role}</Text>
                    ) : null}
                  </View>

                  {memberAvatarUri ? (
                    <Image source={{ uri: memberAvatarUri }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Ionicons name="person" size={24} color="#bbb" />
                    </View>
                  )}
                </View>
              </View>
            );
            })
          )}
        </ScrollView>
      )}

      <TeamMemberModal
        visible={showTeamMemberModal}
        member={editingTeamMember}
        isAddingSelf={isAddingSelf}
        stylistId={profile?.id || ""}
        accountOwnerDefaultName={profile?.name || ""}
        accountOwnerFirebaseUid={user?.id}
        availableServiceGroups={availableServiceGroups}
        onDelete={(memberId, memberName) => {
          const isFreelancer = profile?.isFreelancer === true;
          if (isFreelancer && teamMembers.length === 1) {
            Alert.alert("تنبيه", "يجب أن يكون لديكِ عضو فريق واحد على الأقل (نفسك)");
            return;
          }
          Alert.alert(
            "تأكيد الحذف",
            `هل أنتِ متأكدة من حذف ${memberName}؟`,
            [
              { text: "إلغاء", style: "cancel" },
              {
                text: "حذف",
                style: "destructive",
                onPress: async () => {
                  try {
                    const updated = teamMembers.filter((m) => m.id !== memberId);
                    await persistTeam(updated);
                    setShowTeamMemberModal(false);
                    setEditingTeamMember(null);
                  } catch {
                    Alert.alert("خطأ", "تعذّر حذف العضو.");
                  }
                },
              },
            ]
          );
        }}
        onSave={async (member) => {
          try {
            const updatedTeam = editingTeamMember
              ? teamMembers.map((m) => (m.id === editingTeamMember.id ? member : m))
              : [...teamMembers, member];
            await persistTeam(updatedTeam as TeamMember[]);
            setShowTeamMemberModal(false);
            setEditingTeamMember(null);
            setIsAddingSelf(false);
            Alert.alert("نجح", editingTeamMember ? "تم تحديث العضو بنجاح" : "تم إضافة العضو بنجاح");
          } catch (error) {
            console.error("Error saving team member:", error);
            Alert.alert("خطأ", "تعذّر حفظ العضو.");
          }
        }}
        onCancel={() => {
          setShowTeamMemberModal(false);
          setEditingTeamMember(null);
          setIsAddingSelf(false);
        }}
        onUploadPhoto={async (memberId, imageUri) => {
          try {
            setUploadingTeamPhoto(memberId);
            const uploadedUrl = await uploadImage(imageUri, "stylists/team");
            setTeamMembers((prev) =>
              prev.map((m) => (m.id === memberId ? { ...m, photo: uploadedUrl } : m))
            );
            return uploadedUrl;
          } catch (error: unknown) {
            const message = error instanceof Error ? error.message : "تعذّر رفع الصورة";
            Alert.alert("خطأ", message);
            throw error;
          } finally {
            setUploadingTeamPhoto(null);
          }
        }}
        uploadingPhoto={uploadingTeamPhoto}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f2f2f7",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  addBtn: {
    padding: 4,
  },
  addBtnPlaceholder: {
    width: 32,
  },
  hint: {
    fontSize: 13,
    color: "#666",
    textAlign: "right",
    writingDirection: "rtl",
    marginBottom: 16,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  emptyState: {
    paddingTop: 60,
    paddingHorizontal: 4,
  },
  emptyIconWrap: {
    width: "100%",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    marginTop: 16,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  linkBtn: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: ACCENT,
    borderRadius: 8,
    alignSelf: "flex-end",
  },
  linkBtnText: {
    color: "#fff",
    fontWeight: "600",
    textAlign: "right",
    writingDirection: "rtl",
  },
  expertCard: {
    backgroundColor: "#f9f9f9",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#eee",
  },
  expertRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    flexShrink: 0,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#eee",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  expertInfo: {
    flex: 1,
    minWidth: 0,
    alignItems: "flex-end",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "flex-end",
    width: "100%",
  },
  expertName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    textAlign: "right",
    writingDirection: "rtl",
  },
  expertDetail: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
    textAlign: "right",
    writingDirection: "rtl",
    width: "100%",
  },
  ownerBadge: {
    backgroundColor: "rgba(152, 132, 180, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  ownerBadgeText: {
    fontSize: 11,
    color: ACCENT,
    fontWeight: "600",
  },
  editBtn: {
    padding: 8,
    flexShrink: 0,
  },
});
