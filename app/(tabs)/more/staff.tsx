import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { usePermissions } from "../../../hooks/usePermissions";
import { providerFirebaseApi as providerApi } from "../../../lib/provider/firebase-provider-api";

const ACCENT = "#9884b4";

type TeamListItem = {
  id: string;
  name: string;
  role?: string;
  employeeRole?: "admin" | "employee";
};

export default function StaffManagementScreen() {
  const router = useRouter();
  const { isAdmin } = usePermissions();
  const [team, setTeam] = useState<TeamListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert("غير مصرح", "هذه الصفحة متاحة لصاحبة الحساب فقط.");
      router.back();
      return;
    }
    loadTeam();
  }, [isAdmin]);

  const loadTeam = useCallback(async () => {
    try {
      setLoading(true);
      const profile = await providerApi.getProfile();
      const members: TeamListItem[] = (profile.team || []).map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        employeeRole: m.employeeRole,
      }));
      if (members.length === 0 && profile.name) {
        members.push({
          id: profile.id,
          name: profile.name,
          employeeRole: "admin",
        });
      }
      setTeam(members);
    } catch (error) {
      console.error("Error loading team:", error);
      Alert.alert("خطأ", "تعذّر تحميل أعضاء الفريق.");
    } finally {
      setLoading(false);
    }
  }, []);

  const openProfileTeam = () => {
    router.push("/more/profile");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>أعضاء الفريق</Text>
        <TouchableOpacity onPress={openProfileTeam} style={styles.addBtn}>
          <Ionicons name="settings-outline" size={22} color={ACCENT} />
        </TouchableOpacity>
      </View>

      <Text style={styles.hint}>
        الفريق يُدار من «إدارة الحساب». حالياً حساب واحد (صاحبة الحساب) فقط.
      </Text>

      {loading ? (
        <ActivityIndicator size="large" color={ACCENT} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 20 }}>
          {team.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>لا يوجد أعضاء في الفريق</Text>
              <TouchableOpacity onPress={openProfileTeam} style={styles.linkBtn}>
                <Text style={styles.linkBtnText}>إدارة الحساب</Text>
              </TouchableOpacity>
            </View>
          ) : (
            team.map((member) => (
              <View key={member.id} style={styles.expertCard}>
                <View style={styles.expertInfo}>
                  <Text style={styles.expertName}>{member.name}</Text>
                  {member.role ? (
                    <Text style={styles.expertDetail}>{member.role}</Text>
                  ) : null}
                  <View style={styles.statusRow}>
                    <View style={[styles.statusBadge, styles.statusActive]}>
                      <Text style={styles.statusText}>
                        {member.employeeRole === "admin"
                          ? "صاحبة الحساب"
                          : "عضو فريق"}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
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
  hint: {
    fontSize: 13,
    color: "#666",
    textAlign: "right",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#f8f6fc",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    marginTop: 16,
  },
  linkBtn: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: ACCENT,
    borderRadius: 8,
  },
  linkBtnText: {
    color: "#fff",
    fontWeight: "600",
  },
  expertCard: {
    flexDirection: "row",
    backgroundColor: "#f9f9f9",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#eee",
  },
  expertInfo: {
    flex: 1,
  },
  expertName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
    textAlign: "right",
  },
  expertDetail: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
    textAlign: "right",
  },
  statusRow: {
    flexDirection: "row",
    marginTop: 8,
    justifyContent: "flex-end",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#e0e0e0",
  },
  statusActive: {
    backgroundColor: "rgba(152, 132, 180, 0.2)",
  },
  statusText: {
    fontSize: 12,
    color: ACCENT,
    fontWeight: "500",
  },
});
