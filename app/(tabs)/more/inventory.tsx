import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { SafeAreaView, View, Text, TextInput, Pressable, FlatList, Modal, StyleSheet, Platform, KeyboardAvoidingView, Alert, ScrollView } from "react-native";
import { router } from "expo-router";
import { Swipeable } from "react-native-gesture-handler";
import { inventoryApi } from "../../../lib/inventory/mock";
import type { ID, Product } from "../../../lib/inventory/types";
import { useFonts, NotoNaskhArabic_400Regular, NotoNaskhArabic_500Medium, NotoNaskhArabic_600SemiBold, NotoNaskhArabic_700Bold } from '@expo-google-fonts/noto-naskh-arabic';
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { normalizeArabicDigits } from "../../../lib/arabicDigits";

const ACCENT = "#9884b4";
type Kind = "all" | "retail" | "backbar" | "low";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function InventoryScreen() {
  const [fontsLoaded] = useFonts({
    NotoNaskhArabic_400Regular,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_600SemiBold,
    NotoNaskhArabic_700Bold,
  });

  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [adjustOpen, setAdjustOpen] = useState<{open: boolean; product?: Product}>({open:false});
  const [addOpen, setAddOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const lowCount = useMemo(
    () => products.filter(p => (p.reorderPoint ?? -Infinity) >= p.stockQty).length,
    [products]
  );
  const lowProducts = useMemo(
    () => products.filter(p => typeof p.reorderPoint === "number" && p.stockQty <= (p.reorderPoint ?? -Infinity)),
    [products]
  );
  const [notifGranted, setNotifGranted] = useState<boolean>(false);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    const res = await inventoryApi.listProducts({ query, kind });
    setProducts(res);
    setLoading(false);
  }, [query, kind]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (Platform.OS === "web") return;
      const existing = await Notifications.getPermissionsAsync();
      let granted = existing.granted || existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
      if (!granted) {
        const request = await Notifications.requestPermissionsAsync();
        granted = request.granted || request.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
      }
      if (!cancelled) setNotifGranted(granted);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!notifGranted || Platform.OS === "web") return;

    const currentIds = new Set(lowProducts.map((p) => p.id));
    // Remove recovered products from cache
    notifiedIdsRef.current.forEach((id) => {
      if (!currentIds.has(id)) {
        notifiedIdsRef.current.delete(id);
      }
    });

    const newAlerts = lowProducts.filter((p) => !notifiedIdsRef.current.has(p.id));
    if (!newAlerts.length) return;

    const titles = newAlerts.slice(0, 2).map((p) => p.name).join("، ");
    const body = newAlerts.length === 1
      ? `انخفض مخزون ${newAlerts[0].name} إلى ${newAlerts[0].stockQty}`
      : `انخفض مخزون ${newAlerts.length} منتجات: ${titles}`;

    newAlerts.forEach((p) => notifiedIdsRef.current.add(p.id));

    Notifications.scheduleNotificationAsync({
      content: {
        title: "تنبيه مخزون منخفض",
        body,
        sound: "default",
        data: { reason: "low-stock" },
      },
      trigger: null,
    }).catch(() => {
      // ignore errors silently for now
    });
  }, [lowProducts, notifGranted]);

  const handleExportPdf = useCallback(async () => {
    if (!products.length) {
      Alert.alert("لا توجد بيانات", "لا يوجد مخزون لطباعته مع الإعدادات الحالية.");
      return;
    }

    try {
      const summary = calculateInventorySummary(products);
      const html = buildInventoryHtml(products, kind, query, summary);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "تصدير المخزون",
          UTI: "com.adobe.pdf",
        });
      } else {
        await Print.printAsync({ uri });
      }
    } catch (error) {
      Alert.alert("خطأ", "تعذّر إنشاء تقرير المخزون. حاول مرة أخرى.");
    }
  }, [products, kind, query]);

  const handleExportCsv = useCallback( async () => {
    if (!products.length) {
      Alert.alert("لا توجد بيانات", "لا يوجد مخزون لتصديره كملف CSV.");
      return;
    }

    try {
      const csv = buildInventoryCsv(products, kind, query);
      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && typeof document !== "undefined") {
          const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.setAttribute("download", `inventory-${Date.now()}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        } else {
          Alert.alert("غير مدعوم", "لا يمكن تنزيل ملف CSV في هذا المتصفح.");
        }
        return;
      }
      const fsAny = FileSystem as unknown as Record<string, string | null | undefined>;
      const directory = fsAny.cacheDirectory
        ?? fsAny.documentDirectory
        ?? fsAny.temporaryDirectory
        ?? (Constants as unknown as Record<string, string | null | undefined>).documentDirectory;
      if (!directory) {
        Alert.alert("خطأ", "تعذّر الوصول إلى مجلد التخزين المؤقت.");
        return;
      }
      const fileUri = `${directory}inventory-${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: "utf8" });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "text/csv",
          dialogTitle: "تصدير CSV",
        });
      } else {
        Alert.alert("تم الإنشاء", "تم حفظ ملف CSV في مجلد النظام المؤقت.");
      }
    } catch (error) {
      Alert.alert("خطأ", "تعذّر إنشاء ملف CSV. حاول مرة أخرى.");
    }
  }, [products, kind, query]);

  const handleDelete = async (productId: ID) => {
    Alert.alert(
      "حذف المنتج",
      "هل أنت متأكد من حذف هذا المنتج؟",
      [
        {
          text: "إلغاء",
          style: "cancel"
        },
        {
          text: "حذف",
          style: "destructive",
          onPress: async () => {
            try {
              await inventoryApi.deleteProduct(productId);
              await load();
            } catch (error) {
              Alert.alert("خطأ", "فشل حذف المنتج");
            }
          }
        }
      ]
    );
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>المخزون</Text>
          <View style={styles.headerActions}>
            <Pressable style={styles.exportBtn} onPress={() => setExportMenuOpen(true)}>
              <Text style={styles.exportBtnText}>تصدير</Text>
            </Pressable>
            <Pressable style={styles.logLink} onPress={() => router.push("/more/inventory-log")}>
              <Text style={styles.logLinkText}>عرض السجل</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.searchBox}>
          <TextInput
            placeholder="ابحث عن المنتجات أو الكود"
            value={query}
            onChangeText={(t) => setQuery(normalizeArabicDigits(t))}
            autoCorrect={false}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.chipsRow}>
          <Chip label="الكل" active={kind==="all"} onPress={()=>setKind("all")} />
          <Chip label="تجاري" active={kind==="retail"} onPress={()=>setKind("retail")} />
          <Chip label="داخلي" active={kind==="backbar"} onPress={()=>setKind("backbar")} />
          <Chip label={`منخفض (${lowCount})`} active={kind==="low"} onPress={()=>setKind("low")} badge />
        </View>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item)=>item.id}
        refreshing={loading}
        onRefresh={load}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListEmptyComponent={!loading ? (
          <View style={{ padding: 32, alignItems: "center" }}>
            <Text style={{ color: "#777", textAlign: "right" }}>لا توجد منتجات بعد.</Text>
          </View>
        ) : null}
        renderItem={({ item }) => (
          <SwipeableProductCard
            product={item}
            onAdjust={()=>setAdjustOpen({open:true, product:item})}
            onDelete={handleDelete}
          />
        )}
      />

      {/* FABs */}
      <View style={styles.fabRow}>
        <Pressable style={[styles.fab, styles.shadow]} onPress={()=>setAddOpen(true)}>
          <Text style={styles.fabText}>+ منتج</Text>
        </Pressable>
      </View>

      <AdjustStockModal
        visible={adjustOpen.open}
        product={adjustOpen.product}
        products={products}
        onClose={()=>setAdjustOpen({open:false})}
        onIncrease={async (productId, qty) => {
          await inventoryApi.receiveStock({ productId, qty });
          await load();
        }}
        onDecrease={async (productId, qty) => {
          await inventoryApi.adjustStock({ productId, delta: -qty });
          await load();
        }}
      />

      <AddProductModal
        visible={addOpen}
        onClose={()=>setAddOpen(false)}
        onSubmit={async (draft) => {
          await inventoryApi.createProduct(draft);
          setAddOpen(false);
          await load();
        }}
      />

      <ExportMenuModal
        visible={exportMenuOpen}
        onClose={() => setExportMenuOpen(false)}
        onExportPdf={async () => {
          await handleExportPdf();
          setExportMenuOpen(false);
        }}
        onExportCsv={async () => {
          await handleExportCsv();
          setExportMenuOpen(false);
        }}
      />

    </SafeAreaView>
  );
}

function ProductCard({ product, onAdjust }: { product: Product; onAdjust: () => void }) {
  const isLow = typeof product.reorderPoint === "number"
    ? product.stockQty <= (product.reorderPoint ?? -Infinity)
    : false;
  return (
    <View style={[styles.card, styles.shadow]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>{product.name}</Text>
        {product.sku ? <Text style={styles.cardSku}>رمز: {product.sku}</Text> : null}
        <Text style={styles.cardSub}>{product.isRetail ? "تجاري" : "داخلي"} · {product.unit}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6, justifyContent: "flex-end" }}>
          {isLow && <View style={styles.lowPill}><Text style={styles.lowPillText}>منخفض</Text></View>}
          <Text style={styles.stock}>المتوفر: {product.stockQty}</Text>
        </View>
      </View>
      <Pressable onPress={onAdjust} style={styles.receiveBtn}>
        <Text style={styles.receiveBtnText}>تغيير</Text>
      </Pressable>
    </View>
  );
}

function SwipeableProductCard({ product, onAdjust, onDelete }: { product: Product; onAdjust: () => void; onDelete: (id: ID) => void }) {
  const swipeableRef = useRef<Swipeable>(null);
  const [cardHeight, setCardHeight] = useState(0);

  const renderRightActions = () => (
    <View style={[styles.deleteContainer, { height: cardHeight || undefined }]}>
      <Pressable
        style={[styles.deleteButton, { height: cardHeight ? cardHeight - 12 : undefined }]}
        onPress={() => {
          swipeableRef.current?.close();
          onDelete(product.id);
        }}
      >
        <Text style={styles.deleteButtonText}>حذف</Text>
      </Pressable>
    </View>
  );

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      rightThreshold={40}
    >
      <View onLayout={(e) => setCardHeight(e.nativeEvent.layout.height)}>
        <ProductCard product={product} onAdjust={onAdjust} />
      </View>
    </Swipeable>
  );
}

function Chip({ label, active, onPress, badge }:
  { label: string; active?: boolean; onPress?: () => void; badge?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? { backgroundColor: ACCENT } : { backgroundColor: "#f2f2f2" }]}>
      <Text style={[styles.chipText, active ? { color: "white", fontWeight: "700" } : { color: "#333" }]}>{label}</Text>
      {badge && <View style={styles.dot} />}
    </Pressable>
  );
}

/* ------------ Adjust Stock Modal ------------ */
function AdjustStockModal({
  visible,
  onClose,
  onIncrease,
  onDecrease,
  product,
  products,
}: {
  visible: boolean;
  product?: Product;
  products: Product[];
  onClose: () => void;
  onIncrease: (productId: ID, qty: number) => Promise<void>;
  onDecrease: (productId: ID, qty: number) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<ID | null>(product?.id ?? null);
  const [qty, setQty] = useState<string>("");
  const [mode, setMode] = useState<"increase" | "decrease">("increase");
  const [pendingAdjustments, setPendingAdjustments] = useState<Array<{ id: ID; name: string; qty: number; mode: "increase" | "decrease" }>>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelectedId(product?.id ?? null);
    setQty("");
    setMode("increase");
    setPendingAdjustments([]);
    setSubmitting(false);
  }, [product, visible]);

  const canAdd = Boolean(selectedId && Number(qty) > 0);

  const buildCurrentEntry = () => {
    if (!selectedId) return null;
    const amount = Number.parseFloat(qty);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const name = products.find((p) => p.id === selectedId)?.name ?? "منتج";
    return { id: selectedId, name, qty: amount, mode } as const;
  };

  const handleAddAdjustment = () => {
    const entry = buildCurrentEntry();
    if (!entry) return;
    setPendingAdjustments((prev) => [...prev, entry]);
    setQty("");
  };

  const handleRemove = (index: number) => {
    setPendingAdjustments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmitAll = async () => {
    let queue = pendingAdjustments;
    let usedCurrentEntry = false;

    if (queue.length === 0) {
      const entry = buildCurrentEntry();
      if (!entry) {
        Alert.alert("لا توجد تغييرات", "أضف منتجًا واحدًا على الأقل قبل الحفظ.");
        return;
      }
      queue = [entry];
      usedCurrentEntry = true;
    }

    try {
      setSubmitting(true);
      for (const entry of queue) {
        if (entry.mode === "increase") {
          await onIncrease(entry.id, entry.qty);
        } else {
          await onDecrease(entry.id, entry.qty);
        }
      }
      setPendingAdjustments([]);
      if (usedCurrentEntry) {
        setQty("");
      }
      onClose();
    } catch (error) {
      Alert.alert("خطأ", "تعذّر تطبيق أحد التغييرات. حاول مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalWrap}>
        <View style={[styles.modalCard, styles.shadow, { maxHeight: "85%" }]}>
          <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
            <Text style={styles.modalTitle}>تغيير المخزون</Text>

            <Text style={styles.label}>المنتج</Text>
            <View style={styles.selectBox}>
              {products.length === 0 ? (
                <Text style={{ color: "#777", textAlign: "right", paddingVertical: 8 }}>لا توجد منتجات</Text>
              ) : (
                <View style={{ maxHeight: 200 }}>
                  <ScrollView>
                    {products.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => setSelectedId(item.id)}
                        style={[
                          styles.optionRow,
                          selectedId === item.id && { backgroundColor: "#f5efff", borderColor: ACCENT }
                        ]}
                      >
                        <Text style={{ flex: 1, textAlign: 'right' }}>{item.name}</Text>
                        <Text style={{ opacity: 0.6, textAlign: 'right' }}>المخزون: {item.stockQty}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            <Text style={styles.label}>نوع التغيير</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, justifyContent: "flex-end" }}>
              <Pressable onPress={()=>setMode("increase")} style={[styles.modeToggle, mode === "increase" && styles.modeToggleActive]}>
                <Text style={[styles.modeToggleText, mode === "increase" && styles.modeToggleTextActive]}>إضافة</Text>
              </Pressable>
              <Pressable onPress={()=>setMode("decrease")} style={[styles.modeToggle, mode === "decrease" && styles.modeToggleActive]}>
                <Text style={[styles.modeToggleText, mode === "decrease" && styles.modeToggleTextActive]}>سحب</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>الكمية</Text>
            <TextInput
              keyboardType="number-pad"
              placeholder="مثال: 5"
              value={qty}
              onChangeText={(value) => {
                const normalizedDigits = "٠١٢٣٤٥٦٧٨٩";
                setQty(value.replace(/[٠-٩]/g, (d) => String(normalizedDigits.indexOf(d))));
              }}
              style={[styles.input, { textAlign: 'right' }]}
            />

            <Pressable
              onPress={handleAddAdjustment}
              style={[styles.btn, (!canAdd || submitting) && { opacity: 0.5 }]}
              disabled={!canAdd || submitting}
            >
              <Text style={styles.btnText}>إضافة إلى قائمة التغييرات</Text>
            </Pressable>

            {pendingAdjustments.length > 0 && (
              <View style={styles.pendingList}>
                <Text style={styles.sectionHeading}>التغييرات المعلّقة</Text>
                {pendingAdjustments.map((item, index) => (
                  <View key={`${item.id}-${index}`} style={styles.pendingRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingTitle}>{item.name}</Text>
                      <Text style={styles.pendingMeta}>
                        {item.mode === "increase" ? "إضافة" : "سحب"} · الكمية: {item.qty}
                      </Text>
                    </View>
                    <Pressable onPress={() => handleRemove(index)} style={styles.pendingRemove}>
                      <Text style={styles.pendingRemoveText}>حذف</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={[styles.modalActions, { paddingTop: 12 }]}> 
            <Pressable onPress={onClose} style={[styles.btn, styles.btnGhost]}>
              <Text style={styles.btnGhostText}>إلغاء</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmitAll}
              style={[styles.btn, submitting ? { opacity: 0.4 } : {}]}
              disabled={submitting}
            >
              <Text style={styles.btnText}>
                {submitting
                  ? "جارٍ الحفظ..."
                  : pendingAdjustments.length > 1
                    ? `تطبيق ${pendingAdjustments.length} تغييرات`
                    : "تطبيق التغييرات"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ------------ Add Product Modal ------------ */
function AddProductModal({
  visible, onClose, onSubmit
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (draft: Omit<Product, "id">) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [isRetail, setIsRetail] = useState(true);
  const [unit, setUnit] = useState("pcs");
  const [reorderPoint, setReorderPoint] = useState<string>("2");
  const [barcode, setBarcode] = useState("");
  const [sku, setSku] = useState("");
  const [initialStock, setInitialStock] = useState<string>("");

  useEffect(() => {
    if (!visible) {
      setName("");
      setIsRetail(true);
      setUnit("pcs");
      setReorderPoint("2");
      setBarcode("");
      setSku("");
      setInitialStock("");
    }
  }, [visible]);

  const canSave = name.trim().length > 1;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalWrap}>
        <View style={[styles.modalCard, styles.shadow]}>
          <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
            <Text style={styles.modalTitle}>منتج جديد</Text>

            <Text style={styles.label}>الاسم</Text>
            <TextInput placeholder="اسم المنتج" value={name} onChangeText={setName} style={[styles.input, { textAlign: 'right' }]} />

            <Text style={styles.label}>رمز المنتج (SKU)</Text>
            <TextInput
              placeholder="مثال: SKU-123"
              value={sku}
              onChangeText={setSku}
              style={[styles.input, { textAlign: 'right' }]}
              autoCapitalize="characters"
            />

            <Text style={styles.label}>الوحدة</Text>
            <TextInput placeholder="قطعة / مل / جرام..." value={unit} onChangeText={setUnit} style={[styles.input, { textAlign: 'right' }]} />

            <Text style={styles.label}>الكمية الابتدائية</Text>
            <TextInput
              placeholder="مثال: 10"
              value={initialStock}
              onChangeText={(v) => setInitialStock(normalizeArabicDigits(v))}
              keyboardType="number-pad"
              style={[styles.input, { textAlign: 'right' }]}
            />

            <Text style={styles.label}>الباركود (اختياري)</Text>
            <TextInput
              placeholder="مثال: 6281234567890"
              value={barcode}
              onChangeText={setBarcode}
              style={[styles.input, { textAlign: 'right' }]}
            />

            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8, justifyContent: "flex-end" }}>
              <Pressable onPress={()=>setIsRetail(true)} style={[styles.toggle, isRetail && styles.toggleActive]}>
                <Text style={[styles.toggleText, isRetail && styles.toggleTextActive]}>تجاري</Text>
              </Pressable>
              <Pressable onPress={()=>setIsRetail(false)} style={[styles.toggle, !isRetail && styles.toggleActive]}>
                <Text style={[styles.toggleText, !isRetail && styles.toggleTextActive]}>داخلي</Text>
              </Pressable>
            </View>

            <Text style={styles.label}>نقطة إعادة الطلب</Text>
            <TextInput placeholder="مثال: 3" value={reorderPoint} onChangeText={(v)=>setReorderPoint(normalizeArabicDigits(v))} keyboardType="number-pad" style={[styles.input, { textAlign: 'right' }]} />

            <View style={styles.modalActions}>
              <Pressable onPress={onClose} style={[styles.btn, styles.btnGhost]}>
                <Text style={styles.btnGhostText}>إلغاء</Text>
              </Pressable>
              <Pressable
                disabled={!canSave}
                onPress={async ()=>{
                  if (!canSave) return;
                  const normalizedDigits = "٠١٢٣٤٥٦٧٨٩";
                  const normalizedStock = parseInt(
                    (initialStock || "0").replace(/[٠-٩]/g, (d) => String(normalizedDigits.indexOf(d))),
                    10
                  );
                  await onSubmit({
                    name: name.trim(),
                    isRetail,
                    unit: unit.trim() || "قطعة",
                    stockQty: Math.max(0, Number.isNaN(normalizedStock) ? 0 : normalizedStock),
                    reorderPoint: Number(reorderPoint || 0),
                    sku: sku.trim() ? sku.trim().toUpperCase() : undefined,
                    barcode: barcode.trim() ? barcode.trim() : null,
                    costPrice: null,
                    salePrice: null,
                    supplierId: null,
                    paoMonths: null,
                    expiryDate: null,
                    batchNo: null,
                  } as any);
                }}
                style={[styles.btn, !canSave && { opacity: 0.4 }]}
              >
                <Text style={styles.btnText}>إنشاء</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function calculateInventorySummary(items: Product[]) {
  let totalStockQty = 0;
  let totalRetailQty = 0;
  let totalBackbarQty = 0;
  let totalRetailProducts = 0;
  let totalBackbarProducts = 0;
  let totalValue = 0;
  let lowCount = 0;

  items.forEach((item) => {
    const qty = item.stockQty ?? 0;
    totalStockQty += qty;

    if (item.isRetail) {
      totalRetailQty += qty;
      totalRetailProducts += 1;
    } else {
      totalBackbarQty += qty;
      totalBackbarProducts += 1;
    }

    if (typeof item.reorderPoint === "number" && qty <= item.reorderPoint) {
      lowCount += 1;
    }

    if (typeof item.costPrice === "number") {
      totalValue += item.costPrice * qty;
    }
  });

  return {
    totalProducts: items.length,
    totalStockQty,
    totalValue,
    totalRetailProducts,
    totalRetailQty,
    totalBackbarProducts,
    totalBackbarQty,
    lowCount,
  };
}

type InventorySummary = ReturnType<typeof calculateInventorySummary>;

function formatNumber(value: number) {
  return Number.isFinite(value) ? value.toLocaleString("en-US") : "-";
}

function buildInventoryHtml(items: Product[], filter: Kind, query: string, summary: InventorySummary) {
  const titleMap: Record<Kind, string> = {
    all: "قائمة المخزون بالكامل",
    retail: "المخزون التجاري",
    backbar: "مخزون الخدمات",
    low: "المخزون المنخفض",
  };

  const rows = items.map((item, index) => (
    `<tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(item.name)}</td>
      <td>${item.isRetail ? "تجاري" : "داخلي"}</td>
      <td>${item.unit}</td>
      <td>${item.stockQty}</td>
      <td>${item.reorderPoint ?? "-"}</td>
      <td>${item.sku ?? "-"}</td>
      <td>${item.barcode ?? "-"}</td>
    </tr>`
  )).join("");

  const filterNote = filter === "all" ? "" : ` • الفئة: ${titleMap[filter]}`;
  const searchNote = query ? ` • البحث: ${escapeHtml(query)}` : "";

  return `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>${titleMap[filter]}</title>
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
          .summary {
            margin-bottom: 18px;
            border: 1px solid #e5e5e5;
            border-radius: 12px;
            padding: 12px 16px;
            background-color: rgba(152, 132, 180, 0.5);
          }
          .summary h2 {
            margin-top: 0;
            margin-bottom: 8px;
            font-size: 16px;
            color: #7a6a94;
            text-align: right;
          }
          .summary-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
            gap: 8px 12px;
          }
          .summary-item {
            text-align: right;
            font-size: 13px;
            color: #333;
          }
        </style>
      </head>
      <body>
        <h1>${titleMap[filter]}</h1>
        <div class="meta">تم التصدير في ${escapeHtml(new Date().toLocaleString("ar-SA"))}${filterNote}${searchNote}</div>
        <section class="summary">
          <h2>ملخص سريع</h2>
          <div class="summary-grid">
            <div class="summary-item">عدد المنتجات: ${formatNumber(summary.totalProducts)}</div>
            <div class="summary-item">إجمالي المخزون: ${formatNumber(summary.totalStockQty)}</div>
            <div class="summary-item">منتجات تجارية: ${formatNumber(summary.totalRetailProducts)} (كمية: ${formatNumber(summary.totalRetailQty)})</div>
            <div class="summary-item">منتجات داخلية: ${formatNumber(summary.totalBackbarProducts)} (كمية: ${formatNumber(summary.totalBackbarQty)})</div>
            <div class="summary-item">عدد المنتجات المنخفضة: ${formatNumber(summary.lowCount)}</div>
            <div class="summary-item">القيمة التقديرية: ${formatNumber(summary.totalValue)}</div>
          </div>
        </section>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>المنتج</th>
              <th>النوع</th>
              <th>الوحدة</th>
              <th>الكمية المتوفرة</th>
              <th>نقطة إعادة الطلب</th>
              <th>SKU</th>
              <th>الباركود</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="8">لا توجد بيانات</td></tr>'}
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

function buildInventoryCsv(items: Product[], filter: Kind, query: string) {
  const localeDate = new Date().toLocaleString("ar-SA");
  const header = [
    "الاسم",
    "الفئة",
    "الوحدة",
    "المخزون",
    "نقطة إعادة الطلب",
    "السعر التجزئة",
    "تكلفة الشراء",
    "sku",
    "الباركود",
    "تاريخ التصدير",
    "نوع العرض",
    "البحث",
  ];

  const rows = items.map((item) => [
    quoteCsv(item.name),
    quoteCsv(item.isRetail ? "تجاري" : "داخلي"),
    quoteCsv(item.unit ?? ""),
    quoteCsv(String(item.stockQty ?? 0)),
    quoteCsv(item.reorderPoint != null ? String(item.reorderPoint) : ""),
    quoteCsv(item.salePrice != null ? String(item.salePrice) : ""),
    quoteCsv(item.costPrice != null ? String(item.costPrice) : ""),
    quoteCsv(item.sku ?? ""),
    quoteCsv(item.barcode ?? ""),
    quoteCsv(localeDate),
    quoteCsv(filter),
    quoteCsv(query),
  ]);

  return [header.map(quoteCsv).join(","), ...rows.map((row) => row.join(","))].join("\n");
}

function quoteCsv(value: string) {
  const needsQuotes = /[",\n]/.test(value);
  const safeValue = value.replace(/"/g, '""');
  return needsQuotes ? `"${safeValue}"` : safeValue;
}

function ExportMenuModal({ visible, onClose, onExportPdf, onExportCsv }: {
  visible: boolean;
  onClose: () => void;
  onExportPdf: () => Promise<void>;
  onExportCsv: () => Promise<void>;
}) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.exportOverlay}>
        <View style={[styles.exportCard, styles.shadow]}>
          <Text style={styles.exportTitle}>خيارات التصدير</Text>
          <Pressable style={styles.exportOptionRow} onPress={onExportPdf}>
            <Text style={styles.exportOptionLabel}>ملف PDF</Text>
            <Text style={styles.exportOptionHint}>يشمل ملخصًا وجدول المخزون</Text>
          </Pressable>
          <Pressable style={styles.exportOptionRow} onPress={onExportCsv}>
            <Text style={styles.exportOptionLabel}>ملف CSV</Text>
            <Text style={styles.exportOptionHint}>ملف جدول بيانات قابل للتحرير</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.btnGhost, { marginTop: 8 }]} onPress={onClose}>
            <Text style={styles.btnGhostText}>إلغاء</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 10 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  exportBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ACCENT,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
  },
  exportBtnText: {
    color: "#7a6a94",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
  },
  title: { 
    fontSize: 24, 
    fontWeight: "700",
    color: "#333", 
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_700Bold",
    lineHeight: 32,
    paddingVertical: 4,
  },
  logLink: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  logLinkText: {
    color: "#7a6a94",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  searchBox: { 
    borderWidth: 1, 
    borderColor: "#eee", 
    borderRadius: 12, 
    paddingHorizontal: 12, 
    backgroundColor: "#ffffff",
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    textAlign: 'right',
    fontSize: 16,
    fontFamily: "NotoNaskhArabic_400Regular",
    lineHeight: 22,
    minHeight: 24,
  },
  chipsRow: { flexDirection: "row", gap: 8, marginTop: 4, justifyContent: "flex-end" },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontSize: 13, fontFamily: "NotoNaskhArabic_400Regular", lineHeight: 18, paddingVertical: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "white" },
  card: { backgroundColor: "#fff", borderRadius: 18, padding: 16, marginBottom: 14, flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#f0eff7" },
  shadow: { shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cardTitle: { 
    fontSize: 16, 
    fontWeight: "700",
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    lineHeight: 22,
    paddingVertical: 2,
  },
  cardSku: {
    fontSize: 13,
    color: "#222",
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_500Medium",
    lineHeight: 18,
    paddingVertical: 1,
  },
  cardSub: { 
    color: "#666", 
    marginTop: 2,
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_400Regular",
    lineHeight: 18,
    paddingVertical: 1,
  },
  stock: { 
    fontWeight: "600",
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_500Medium",
    lineHeight: 18,
    paddingVertical: 1,
  },
  lowPill: {
    marginRight: 8,
    backgroundColor: "#ffe6e6",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  lowPillText: {
    color: "#cc2b2b",
    fontWeight: "700",
    fontSize: 12,
    fontFamily: "NotoNaskhArabic_600SemiBold",
    lineHeight: 16,
    paddingVertical: 1,
  },
  receiveBtn: { 
    backgroundColor: ACCENT, 
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center", 
    justifyContent: "center" 
  },
  receiveBtnText: { 
    color: "white", 
    fontWeight: "700", 
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 14,
    lineHeight: 18,
  },
  fabRow: { position: "absolute", bottom: 20, left: 16, right: 16, flexDirection: "row", gap: 12, justifyContent: "flex-start" },
  fab: { backgroundColor: ACCENT, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 14 },
  fabText: { color: "white", fontWeight: "700", fontFamily: "NotoNaskhArabic_600SemiBold", lineHeight: 20, paddingVertical: 2 },
  fabOutline: { backgroundColor: "white", borderRadius: 24, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: ACCENT },
  fabOutlineText: { color: ACCENT, fontWeight: "700", fontFamily: "NotoNaskhArabic_600SemiBold", lineHeight: 20, paddingVertical: 2 },
  modalWrap: { flex: 1, backgroundColor: "rgba(0,0,0,0.2)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "white", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 8 },
  modalTitle: { 
    fontSize: 18, 
    fontWeight: "800",
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_700Bold",
    lineHeight: 24,
    paddingVertical: 4,
  },
  label: { 
    fontWeight: "700", 
    marginTop: 8, 
    marginBottom: 4,
    textAlign: "right",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    lineHeight: 20,
    paddingVertical: 2,
  },
  input: { borderWidth: 1, borderColor: "#eee", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#ffffff", fontFamily: "NotoNaskhArabic_400Regular" },
  selectBox: { borderWidth: 1, borderColor: "#eee", borderRadius: 10, backgroundColor: "#fff" },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderBottomWidth: 1, borderColor: "#f3f3f3", borderRadius: 8 },
  modalActions: { flexDirection: "row", justifyContent: "flex-start", gap: 12, marginTop: 12 },
  btn: { backgroundColor: ACCENT, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12 },
  btnText: { color: "white", fontWeight: "800", fontFamily: "NotoNaskhArabic_700Bold", lineHeight: 20, paddingVertical: 2 },
  btnGhost: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#ddd" },
  btnGhostText: { color: "#333", fontWeight: "700", fontFamily: "NotoNaskhArabic_600SemiBold", lineHeight: 20, paddingVertical: 2 },
  toggle: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#f1f1f1",
    alignItems: "center",
    justifyContent: "center",
  },
  toggleActive: {
    backgroundColor: ACCENT,
  },
  toggleText: {
    fontWeight: "700",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    lineHeight: 18,
    paddingVertical: 1,
    color: "#333",
  },
  toggleTextActive: {
    color: "white",
  },
  modeToggle: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e4e4e4",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  modeToggleActive: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  modeToggleText: {
    fontWeight: "700",
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
    color: "#333",
    textAlign: "center",
  },
  modeToggleTextActive: {
    color: "white",
  },
  deleteContainer: {
    justifyContent: "flex-start",
    alignItems: "flex-end",
    width: 80,
    marginBottom: 12,
    paddingTop: 0,
    marginLeft: 8,
  },
  deleteButton: {
    backgroundColor: "#ff4444",
    justifyContent: "center",
    alignItems: "center",
    width: 80,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  deleteButtonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
    fontFamily: "NotoNaskhArabic_600SemiBold",
    lineHeight: 20,
    paddingVertical: 2,
  },
  exportOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  exportCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxWidth: 360,
    alignItems: "stretch",
    gap: 10,
  },
  exportTitle: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 18,
    textAlign: "right",
    color: "#333",
  },
  exportOptionRow: {
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e6ddff",
    paddingHorizontal: 16,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
    flexDirection: "column",
    gap: 4,
  },
  exportOptionLabel: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 16,
    color: "#6540b3",
    textAlign: "right",
  },
  exportOptionHint: {
    fontFamily: "NotoNaskhArabic_400Regular",
    fontSize: 13,
    color: "#555",
    textAlign: "right",
  },
  sectionHeading: {
    fontFamily: "NotoNaskhArabic_700Bold",
    fontSize: 16,
    color: "#2f2369",
    textAlign: "right",
    marginBottom: 6,
  },
  pendingList: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#eadfff",
    borderRadius: 14,
    padding: 12,
    gap: 10,
    backgroundColor: "rgba(152, 132, 180, 0.5)",
  },
  pendingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pendingTitle: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    fontSize: 15,
    color: "#333",
    textAlign: "right",
  },
  pendingMeta: {
    fontFamily: "NotoNaskhArabic_500Medium",
    fontSize: 13,
    color: "#555",
    textAlign: "right",
  },
  pendingRemove: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f3c7c7",
    backgroundColor: "#fff4f4",
  },
  pendingRemoveText: {
    fontFamily: "NotoNaskhArabic_600SemiBold",
    color: "#c63939",
    fontSize: 13,
  },
});
