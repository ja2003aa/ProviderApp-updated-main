import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  SafeAreaView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../../context/AuthContext";
import { usePermissions } from "../../../hooks/usePermissions";
import { authApi } from "../../../lib/auth/mock";
import type { User } from "../../../lib/auth/types";

const ACCENT = "#9884b4";

export default function StaffManagementScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [experts, setExperts] = useState<User[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedExpert, setSelectedExpert] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    employeeId: "",
  });

  useEffect(() => {
    if (!isAdmin) {
      Alert.alert("غير مصرح", "هذه الصفحة متاحة للمديرة فقط.");
      router.back();
      return;
    }
    loadExperts();
  }, [isAdmin]);

  const loadExperts = useCallback(() => {
    try {
      const allExperts = authApi.getExperts();
      setExperts(allExperts);
    } catch (error) {
      console.error("Error loading experts:", error);
      Alert.alert("خطأ", "تعذّر تحميل قائمة الخبيرات.");
    }
  }, []);

  const handleAdd = () => {
    setFormData({ name: "", email: "", phone: "", employeeId: "" });
    setSelectedExpert(null);
    setAddModalOpen(true);
  };

  const handleEdit = (expert: User) => {
    setSelectedExpert(expert);
    setFormData({
      name: expert.name,
      email: expert.email || "",
      phone: expert.phone || "",
      employeeId: expert.employeeId || "",
    });
    setEditModalOpen(true);
  };

  const handleDelete = (expertId: string) => {
    Alert.alert(
      "تأكيد الحذف",
      "هل أنت متأكدة من حذف هذه الخبيرة؟",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: () => {
            try {
              authApi.deleteExpert(expertId);
              loadExperts();
              Alert.alert("تم الحذف", "تم حذف الخبيرة بنجاح.");
            } catch (error: any) {
              Alert.alert("خطأ", error.message || "تعذّر حذف الخبيرة.");
            }
          },
        },
      ]
    );
  };

  const handleSave = () => {
    if (!formData.name.trim()) {
      Alert.alert("خطأ", "الرجاء إدخال اسم الخبيرة.");
      return;
    }

    try {
      if (selectedExpert) {
        // Update existing expert
        authApi.updateExpert(selectedExpert.id, {
          name: formData.name.trim(),
          email: formData.email.trim() || undefined,
          phone: formData.phone.trim() || undefined,
          employeeId: formData.employeeId.trim() || undefined,
        });
        Alert.alert("تم التحديث", "تم تحديث بيانات الخبيرة بنجاح.");
      } else {
        // Add new expert
        authApi.addExpert({
          name: formData.name.trim(),
          email: formData.email.trim() || undefined,
          phone: formData.phone.trim() || undefined,
          employeeId: formData.employeeId.trim() || undefined,
          role: "expert",
          isActive: true,
        });
        Alert.alert("تم الإضافة", "تم إضافة الخبيرة بنجاح.");
      }
      loadExperts();
      setAddModalOpen(false);
      setEditModalOpen(false);
      setFormData({ name: "", email: "", phone: "", employeeId: "" });
      setSelectedExpert(null);
    } catch (error: any) {
      Alert.alert("خطأ", error.message || "تعذّر حفظ البيانات.");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>إدارة الخبيرات</Text>
        <TouchableOpacity onPress={handleAdd} style={styles.addBtn}>
          <Ionicons name="add" size={24} color={ACCENT} />
        </TouchableOpacity>
      </View>

      {/* Experts List */}
      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 20 }}>
        {experts.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>لا توجد خبيرات مسجلة</Text>
            <Text style={styles.emptySubtext}>اضغط على زر الإضافة لإضافة خبيرة جديدة</Text>
          </View>
        ) : (
          experts.map((expert) => (
            <View key={expert.id} style={styles.expertCard}>
              <View style={styles.expertInfo}>
                <Text style={styles.expertName}>{expert.name}</Text>
                {expert.email && <Text style={styles.expertDetail}>{expert.email}</Text>}
                {expert.phone && <Text style={styles.expertDetail}>{expert.phone}</Text>}
                {expert.employeeId && (
                  <Text style={styles.expertDetail}>رقم الموظفة: {expert.employeeId}</Text>
                )}
                <View style={styles.statusRow}>
                  <View style={[styles.statusBadge, expert.isActive && styles.statusActive]}>
                    <Text style={styles.statusText}>{expert.isActive ? "نشطة" : "غير نشطة"}</Text>
                  </View>
                </View>
              </View>
              <View style={styles.expertActions}>
                <TouchableOpacity
                  onPress={() => handleEdit(expert)}
                  style={[styles.actionBtn, styles.editBtn]}
                >
                  <Ionicons name="create-outline" size={20} color={ACCENT} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDelete(expert.id)}
                  style={[styles.actionBtn, styles.deleteBtn]}
                >
                  <Ionicons name="trash-outline" size={20} color="#e74c3c" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Add Expert Modal */}
      <Modal visible={addModalOpen} animationType="slide" transparent onRequestClose={() => setAddModalOpen(false)}>
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>إضافة خبيرة جديدة</Text>
              <TouchableOpacity onPress={() => setAddModalOpen(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>الاسم *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(text) => setFormData({ ...formData, name: text })}
                  placeholder="اسم الخبيرة"
                  placeholderTextColor="#999"
                />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>البريد الإلكتروني</Text>
                <TextInput
                  style={styles.input}
                  value={formData.email}
                  onChangeText={(text) => setFormData({ ...formData, email: text })}
                  placeholder="example@zaina.com"
                  placeholderTextColor="#999"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>الجوال</Text>
                <TextInput
                  style={styles.input}
                  value={formData.phone}
                  onChangeText={(text) => setFormData({ ...formData, phone: text })}
                  placeholder="05XXXXXXXX"
                  placeholderTextColor="#999"
                  keyboardType="phone-pad"
                />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>رقم الموظفة</Text>
                <TextInput
                  style={styles.input}
                  value={formData.employeeId}
                  onChangeText={(text) => setFormData({ ...formData, employeeId: text })}
                  placeholder="يربط الخبيرة بالموظفة في التقويم"
                  placeholderTextColor="#999"
                />
              </View>
              <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>حفظ</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Edit Expert Modal */}
      <Modal visible={editModalOpen} animationType="slide" transparent onRequestClose={() => setEditModalOpen(false)}>
        <SafeAreaView style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>تعديل بيانات الخبيرة</Text>
              <TouchableOpacity onPress={() => setEditModalOpen(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>الاسم *</Text>
                <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(text) => setFormData({ ...formData, name: text })}
                  placeholder="اسم الخبيرة"
                  placeholderTextColor="#999"
                />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>البريد الإلكتروني</Text>
                <TextInput
                  style={styles.input}
                  value={formData.email}
                  onChangeText={(text) => setFormData({ ...formData, email: text })}
                  placeholder="example@zaina.com"
                  placeholderTextColor="#999"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>الجوال</Text>
                <TextInput
                  style={styles.input}
                  value={formData.phone}
                  onChangeText={(text) => setFormData({ ...formData, phone: text })}
                  placeholder="05XXXXXXXX"
                  placeholderTextColor="#999"
                  keyboardType="phone-pad"
                />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>رقم الموظفة</Text>
                <TextInput
                  style={styles.input}
                  value={formData.employeeId}
                  onChangeText={(text) => setFormData({ ...formData, employeeId: text })}
                  placeholder="يربط الخبيرة بالموظفة في التقويم"
                  placeholderTextColor="#999"
                />
              </View>
              <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
                <Text style={styles.saveBtnText}>حفظ التغييرات</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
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
    fontSize: 20,
    fontWeight: "600",
    color: "pink",
    textAlign:"right",
  },
  addBtn: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    textAlign:"left",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#666",
    marginTop: 16,
    textAlign:"left",
  },
  emptySubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,

  },
  expertCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    
  },
  expertInfo: {
    flex: 1,
  },
  expertName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  expertDetail: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  statusRow: {
    marginTop: 8,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#f0f0f0",
  },
  statusActive: {
    backgroundColor: "rgba(152, 132, 180, 0.1)",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#666",
  },
  expertActions: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  editBtn: {
    backgroundColor: "rgba(152, 132, 180, 0.1)",
  },
  deleteBtn: {
    backgroundColor: "rgba(231, 76, 60, 0.1)",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 20,
    width: "90%",
    maxHeight: "80%",
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",

    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#333",
    
  },
  modalBody: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: "#333",
    
  },
  saveBtn: {
    backgroundColor: ACCENT,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 10,
  },
  saveBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
