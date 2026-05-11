import React, { useEffect, useMemo, useState } from "react";
import { SafeAreaView, View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator, Alert, TextInput, ScrollView, Modal } from "react-native";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from "@expo-google-fonts/noto-naskh-arabic";
import { inventoryApi } from "../../../lib/inventory/mock";
import type { InventoryAction, InventoryMovement, Product } from "../../../lib/inventory/types";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Ionicons } from "@expo/vector-icons";

const ACCENT = "#9884b4";

const FILTERS: Array<{ label: string; value: FilterValue }> = [
  { label: "الكل", value: "all" },
  { label: "إضافة", value: "receive" },
  { label: "سحب", value: "adjust" },
];

type FilterValue = "all" | Extract<InventoryAction, "receive" | "adjust">;

export default function InventoryLogScreen() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });
  const [items, setItems] = useState<InventoryMovement[]>([]);
  const [productNames, setProductNames] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<FilterValue>("all");
  const [loading, setLoading] = useState(true);
  const [productFilter, setProductFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [filterOpen, setFilterOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [movements, products] = await Promise.all([
        inventoryApi.listMovements({ limit: 200 }),
        inventoryApi.listProducts(),
      ]);
      setItems(movements);
      const lookup: Record<string, string> = {};
      (products as Product[]).forEach((prod) => {
        lookup[prod.id] = prod.name;
      });
      setProductNames(lookup);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (productFilter !== "all" && !items.some((m) => m.productId === productFilter)) {
      setProductFilter("all");
    }
    if (userFilter !== "all" && !items.some((m) => m.userId === userFilter)) {
      setUserFilter("all");
    }
  }, [items, productFilter, userFilter]);

  const productOptions = useMemo(() => {
    const optionMap = new Map<string, string>();
    items.forEach((movement) => {
      if (!movement.productId) return;
      const name = movement.productName ?? productNames[movement.productId] ?? "منتج غير معروف";
      optionMap.set(movement.productId, name);
    });
    return Array.from(optionMap.entries()).sort((a, b) => a[1].localeCompare(b[1], "ar"));
  }, [items, productNames]);

  const userOptions = useMemo(() => {
    const optionMap = new Map<string, string>();
    items.forEach((movement) => {
      const label = movement.userName ?? movement.userId;
      if (movement.userId) {
        optionMap.set(movement.userId, label ?? movement.userId);
      }
    });
    return Array.from(optionMap.entries()).sort((a, b) => a[1].localeCompare(b[1], "ar"));
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((movement) => {
      if (filter !== "all" && movement.action !== filter) return false;
      if (productFilter !== "all" && movement.productId !== productFilter) return false;
      if (userFilter !== "all" && movement.userId !== userFilter) return false;

      const term = search.trim().toLowerCase();
      if (term.length) {
        const haystack = [
          movement.productName ?? productNames[movement.productId] ?? "",
          movement.productId,
          movement.userName ?? movement.userId,
          renderActionLabel(movement.action),
          movement.note ?? "",
        ].join(" ").toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });
  }, [items, filter, productFilter, userFilter, search, productNames]);

  const handleExport = async () => {
    if (!filtered.length) {
      Alert.alert("لا يوجد بيانات", "لا توجد حركات لتصديرها حالياً.");
      return;
    }

    try {
      const html = buildMovementsHtml(filtered, productNames);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "تصدير سجل المخزون",
          UTI: "com.adobe.pdf",
        });
      } else {
        await Print.printAsync({ uri });
      }
    } catch (error) {
      console.error("export error", error);
      Alert.alert("خطأ", "تعذّر إنشاء ملف PDF. حاول مرة أخرى.");
    }
  };

  if (!fontsLoaded) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={ACCENT} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.title}>سجل المخزون</Text>
          <View style={styles.headerActions}>
            <Pressable onPress={() => setFilterOpen(true)} style={styles.filterBtn}>
              <Ionicons name="options-outline" size={20} color="#7a6a94" />
            </Pressable>
            <Pressable onPress={handleExport} style={styles.exportBtn}>
              <Text style={styles.exportBtnText}>تصدير</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.searchRow}>
          <TextInput
            placeholder="ابحث في السجل"
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            textAlign="right"
          />
        </View>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshing={loading}
        onRefresh={load}
        ListEmptyComponent={!loading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>لا توجد حركات حتى الآن.</Text>
          </View>
        ) : null}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardProduct}>{item.productName ?? productNames[item.productId] ?? "منتج غير معروف"}</Text>
            <View style={styles.cardHeader}>
              <Text style={styles.cardAction}>{renderActionLabel(item.action)}</Text>
              <Text style={styles.cardQty}>{item.qty}</Text>
            </View>
            <Text style={styles.cardLine}>المعرف: {item.productId}</Text>
            <Text style={styles.cardLine}>المخزون: {item.oldQty} ← {item.newQty}</Text>
            <Text style={styles.cardUser}>المستخدم: {item.userName ?? item.userId}</Text>
            <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
            {item.note ? <Text style={styles.cardNote}>ملاحظة: {item.note}</Text> : null}
          </View>
        )}
      />

      <FilterModal
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        currentAction={filter}
        currentProduct={productFilter}
        currentUser={userFilter}
        onApply={({ action, product, user }) => {
          setFilter(action);
          setProductFilter(product);
          setUserFilter(user);
          setFilterOpen(false);
        }}
        onReset={() => {
          setFilter("all");
          setProductFilter("all");
          setUserFilter("all");
        }}
        productOptions={productOptions}
        userOptions={userOptions}
      />
    </SafeAreaView>
  );
}

function renderActionLabel(action: InventoryAction) {
  switch (action) {
    case "create-product":
      return "إنشاء منتج";
    case "delete-product":
      return "حذف منتج";
    case "receive":
      return "إضافة";
    case "adjust":
      return "سحب";
    case "sale":
      return "بيع";
    case "use":
      return "استهلاك";
    default:
      return action;
  }
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("ar-SA");
  } catch (err) {
    return iso;
  }
}

function buildMovementsHtml(movements: InventoryMovement[], productNames: Record<string, string>) {
  const rows = movements.map((movement, index) => {
    const action = renderActionLabel(movement.action);
    const product = productNames[movement.productId] ?? "منتج غير معروف";
    const note = movement.note ?? "";

    return `
      <tr>
        <td>${escapeHtml((index + 1).toString())}</td>
        <td>${escapeHtml(formatDate(movement.createdAt))}</td>
        <td>${escapeHtml(product)}</td>
        <td>${escapeHtml(movement.productId)}</td>
        <td>${escapeHtml(action)}</td>
        <td>${escapeHtml(movement.qty.toString())}</td>
        <td>${escapeHtml(movement.oldQty.toString())}</td>
        <td>${escapeHtml(movement.newQty.toString())}</td>
        <td>${escapeHtml(movement.userName ?? movement.userId)}</td>
        <td>${escapeHtml(note)}</td>
      </tr>
    `;
  }).join("");

  return `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>سجل المخزون</title>
        <style>
          @page { size: A4; margin: 18mm 16mm; }
          body {
            font-family: 'Noto Naskh Arabic', 'Tahoma', 'Arial', sans-serif;
            color: #222;
            background-color: #fff;
          }
          h1 {
            text-align: center;
            margin-bottom: 4px;
          }
          .meta {
            text-align: center;
            color: #555;
            font-size: 12px;
            margin-bottom: 16px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            direction: rtl;
          }
          th, td {
            border: 1px solid #e5e5e5;
            padding: 8px 10px;
            font-size: 12px;
            text-align: right;
          }
          th {
            background-color: rgba(152, 132, 180, 0.5);
            color: #7a6a94;
            font-size: 13px;
          }
          tbody tr:nth-child(even) {
            background-color: #ffffff;
          }
        </style>
      </head>
      <body>
        <h1>سجل المخزون</h1>
        <div class="meta">تم التصدير في ${escapeHtml(new Date().toLocaleString("ar-SA"))}</div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>التاريخ</th>
              <th>المنتج</th>
              <th>المعرف</th>
              <th>العملية</th>
              <th>الكمية</th>
              <th>المخزون السابق</th>
              <th>المخزون الجديد</th>
              <th>المستخدم</th>
              <th>ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </body>
    </html>
  `;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (match) => {
    switch (match) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#039;";
      default:
        return match;
    }
  });
}

function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active ? { backgroundColor: ACCENT } : { backgroundColor: "#f3f3f3" },
      ]}
    >
      <Text style={[styles.chipText, active ? styles.chipTextActive : styles.chipTextIdle]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_700Bold",
    lineHeight: 32,
  },
  filters: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  searchRow: {
    marginTop: 12,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: "#e5dcff",
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 14,
  },
  secondaryFilters: {
    marginTop: 12,
    gap: 6,
  },
  sectionLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    color: "#4d3aa4",
    textAlign: "right",
  },
  inlineChips: {
    flexDirection: "row",
    gap: 8,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e6ddff",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f7f3ff",
  },
  exportBtn: {
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: ACCENT,
  },
  exportBtnText: {
    color: "#7a6a94",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  chipText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
  },
  chipTextActive: {
    color: "white",
    fontWeight: "700",
  },
  chipTextIdle: {
    color: "#333",
    fontWeight: "600",
  },
  listContainer: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  emptyState: {
    padding: 32,
    alignItems: "center",
  },
  emptyText: {
    color: "#777",
    fontFamily: "NotoNaskhArabic_500Medium",
  },
  card: {
    borderWidth: 1,
    borderColor: "#f0f0f0",
    borderRadius: 16,
    padding: 14,
    gap: 6,
    backgroundColor: "white",
  },
  cardProduct: {
    fontFamily: "NotoNaskhArabic_700Bold",
    color: "#222",
    textAlign: "right",
    fontSize: 16,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardAction: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#333",
  },
  cardQty: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: ACCENT,
  },
  cardLine: {
    fontFamily: "NotoNaskhArabic_500Medium",
    color: "#555",
    textAlign: "right",
  },
  cardUser: {
    fontFamily: "NotoNaskhArabic_500Medium",
    color: "#444",
    textAlign: "right",
  },
  cardDate: {
    fontFamily: "NotoNaskhArabic_400Regular",
    color: "#999",
    textAlign: "right",
    fontSize: 12,
  },
  cardNote: {
    marginTop: 6,
    fontFamily: "NotoNaskhArabic_500Medium",
    color: "#5c4a97",
    textAlign: "right",
  },
  filterOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  filterCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    width: "100%",
    maxWidth: 420,
    gap: 16,
  },
  filterTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 20,
    textAlign: "right",
    color: "#2f2369",
  },
  filterSection: {
    gap: 10,
  },
  filterLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 15,
    textAlign: "right",
    color: "#4d3aa4",
  },
  filterChipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  btnSecondary: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d3c7ff",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#fff",
  },
  btnSecondaryText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#5a43b8",
    fontSize: 14,
  },
  btnPrimary: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: ACCENT,
  },
  btnPrimaryText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#fff",
    fontSize: 15,
  },
});

type FilterSelection = {
  action: FilterValue;
  product: string;
  user: string;
};

function FilterModal({
  visible,
  onClose,
  currentAction,
  currentProduct,
  currentUser,
  onApply,
  onReset,
  productOptions,
  userOptions,
}: {
  visible: boolean;
  onClose: () => void;
  currentAction: FilterValue;
  currentProduct: string;
  currentUser: string;
  onApply: (selection: FilterSelection) => void;
  onReset: () => void;
  productOptions: Array<[string, string]>;
  userOptions: Array<[string, string]>;
}) {
  const [actionSelection, setActionSelection] = useState<FilterValue>(currentAction);
  const [productSelection, setProductSelection] = useState<string>(currentProduct);
  const [userSelection, setUserSelection] = useState<string>(currentUser);

  useEffect(() => {
    if (visible) {
      setActionSelection(currentAction);
      setProductSelection(currentProduct);
      setUserSelection(currentUser);
    }
  }, [visible, currentAction, currentProduct, currentUser]);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.filterOverlay}>
        <View style={[styles.filterCard, styles.shadow]}>
          <Text style={styles.filterTitle}>خيارات الفلترة</Text>

          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>نوع العملية</Text>
            <View style={styles.filterChipWrap}>
              {FILTERS.map(({ label, value }) => (
                <Chip
                  key={value}
                  label={label}
                  active={actionSelection === value}
                  onPress={() => setActionSelection(value)}
                />
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>المنتج</Text>
            <View style={styles.filterChipWrap}>
              <Chip label="الكل" active={productSelection === "all"} onPress={() => setProductSelection("all")} />
              {productOptions.map(([id, name]) => (
                <Chip key={id} label={name} active={productSelection === id} onPress={() => setProductSelection(id)} />
              ))}
            </View>
          </View>

          <View style={styles.filterSection}>
            <Text style={styles.filterLabel}>المستخدم</Text>
            <View style={styles.filterChipWrap}>
              <Chip label="الكل" active={userSelection === "all"} onPress={() => setUserSelection("all")} />
              {userOptions.map(([id, name]) => (
                <Chip key={id} label={name} active={userSelection === id} onPress={() => setUserSelection(id)} />
              ))}
            </View>
          </View>

          <View style={styles.filterFooter}>
            <Pressable style={styles.btnSecondary} onPress={() => {
              onReset();
              onClose();
            }}>
              <Text style={styles.btnSecondaryText}>إعادة تعيين</Text>
            </Pressable>
            <Pressable
              style={styles.btnPrimary}
              onPress={() => onApply({ action: actionSelection, product: productSelection, user: userSelection })}
            >
              <Text style={styles.btnPrimaryText}>تطبيق</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

