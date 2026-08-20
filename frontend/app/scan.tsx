/** Step 1 – Capture receipt: camera live preview + gallery picker + AI extraction. */
import { useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Image } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, spacing, radius, shadow } from "@/src/theme";
import { api } from "@/src/api";
import { useReceipt } from "@/src/ReceiptContext";

export default function ScanScreen() {
  const router = useRouter();
  const { loadFromScan } = useReceipt();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [captured, setCaptured] = useState<string | null>(null); // preview uri
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const compressToBase64 = async (uri: string): Promise<string> => {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1400 } }],
      {
        compress: 0.75,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );
    return manipulated.base64 || "";
  };

  const takePicture = async () => {
    if (!cameraRef.current) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (photo?.uri) setCaptured(photo.uri);
    } catch (e) {
      console.warn(e);
      setError("No se pudo tomar la foto");
    }
  };

  const pickFromGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9,
    });
    if (!res.canceled && res.assets[0]) {
      setCaptured(res.assets[0].uri);
    }
  };

  const process = async () => {
    if (!captured) return;
    setProcessing(true);
    setError(null);
    try {
      const b64 = await compressToBase64(captured);
      if (!b64) throw new Error("No se pudo procesar la imagen");
      const result = await api.scanReceipt(b64);
      loadFromScan({
        items: result.items,
        subtotal: result.subtotal,
        tax: result.tax,
        tip: result.tip,
        total: result.total,
        merchant: result.merchant,
        currency: result.currency,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/items");
    } catch (e: any) {
      console.warn("scan error", e);
      setError(e?.message || "Error al analizar el recibo");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setProcessing(false);
    }
  };

  // ---- Render permission state
  if (!permission) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <Header title="Escanear recibo" onBack={() => router.back()} />
        <View style={styles.permissionBox} testID="camera-permission-box">
          <Ionicons name="camera-outline" size={56} color={colors.primary} />
          <Text style={styles.permTitle}>Necesitamos acceso a la cámara</Text>
          <Text style={styles.permText}>
            Para escanear recibos y extraer los platos automáticamente.
          </Text>
          <TouchableOpacity
            testID="request-camera-permission"
            style={styles.primaryBtn}
            onPress={requestPermission}
          >
            <Text style={styles.primaryBtnText}>Permitir cámara</Text>
          </TouchableOpacity>
          {!permission.canAskAgain && (
            <Text style={styles.permHint}>
              Si ya lo rechazaste, actívalo en Ajustes {'>'} SplitBill.
            </Text>
          )}
          <TouchableOpacity
            testID="pick-from-gallery-fallback"
            onPress={pickFromGallery}
            style={styles.linkBtn}
          >
            <Ionicons name="images-outline" size={18} color={colors.primary} />
            <Text style={styles.linkText}>Elegir desde galería</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ---- Preview & confirm
  if (captured) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <Header title="Confirmar foto" onBack={() => setCaptured(null)} />
        <View style={styles.previewWrap}>
          <Image source={{ uri: captured }} style={styles.previewImg} resizeMode="contain" />
        </View>
        {error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        <View style={styles.previewActions}>
          <TouchableOpacity
            testID="retake-photo-button"
            style={styles.secondaryBtn}
            onPress={() => setCaptured(null)}
            disabled={processing}
          >
            <Ionicons name="refresh" size={18} color={colors.text} />
            <Text style={styles.secondaryBtnText}>Repetir</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="analyze-receipt-button"
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={process}
            disabled={processing}
          >
            {processing ? (
              <>
                <ActivityIndicator color={colors.textInverse} />
                <Text style={styles.primaryBtnText}>Analizando…</Text>
              </>
            ) : (
              <>
                <Ionicons name="sparkles" size={18} color={colors.textInverse} />
                <Text style={styles.primaryBtnText}>Analizar con IA</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ---- Live camera
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <Header title="Escanear recibo" onBack={() => router.back()} />
      <View style={styles.cameraWrap} testID="camera-preview">
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
        <View style={styles.frame} pointerEvents="none">
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>
        <View style={styles.hintBox} pointerEvents="none">
          <Text style={styles.hintText}>Encuadra el recibo dentro del marco</Text>
        </View>
      </View>
      <View style={styles.cameraActions}>
        <TouchableOpacity
          testID="open-gallery-button"
          onPress={pickFromGallery}
          style={styles.iconBtn}
        >
          <Ionicons name="images-outline" size={26} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          testID="shutter-button"
          onPress={takePicture}
          style={styles.shutterOuter}
          activeOpacity={0.8}
        >
          <View style={styles.shutterInner} />
        </TouchableOpacity>
        <View style={{ width: 44 }} />
      </View>
    </SafeAreaView>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.headerRow}>
      <TouchableOpacity onPress={onBack} testID="back-button" hitSlop={10}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={{ width: 26 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: colors.text },

  cameraWrap: {
    flex: 1,
    margin: spacing.md,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  frame: {
    position: "absolute",
    top: 40,
    left: 30,
    right: 30,
    bottom: 40,
  },
  corner: {
    position: "absolute",
    width: 34,
    height: 34,
    borderColor: "#FFFFFF",
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  hintBox: {
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  hintText: {
    color: "#fff",
    fontSize: 13,
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },

  cameraActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.primary,
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
  },

  previewWrap: {
    flex: 1,
    margin: spacing.md,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  previewImg: { width: "100%", height: "100%" },

  previewActions: {
    flexDirection: "row",
    padding: spacing.md,
    gap: spacing.sm,
  },

  primaryBtn: {
    flexDirection: "row",
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: colors.textInverse, fontWeight: "700", fontSize: 15 },
  secondaryBtn: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryBtnText: { color: colors.text, fontWeight: "700", fontSize: 15 },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: spacing.md,
    padding: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },

  permissionBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.md,
  },
  permTitle: { fontSize: 18, fontWeight: "700", color: colors.text, textAlign: "center" },
  permText: { fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 20 },
  permHint: { fontSize: 12, color: colors.textMuted, textAlign: "center" },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm },
  linkText: { color: colors.primary, fontWeight: "600" },
});
