import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useAuth, useAuthUser } from "@/context/AuthContext";
import Colors from "@/constants/colors";
import { Avatar } from "@/components/Avatar";
import { apiFetch, apiFormData } from "@/lib/api";

function SettingRow({
  icon,
  label,
  value,
  onPress,
  danger,
  right,
}: {
  icon: string;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: React.ReactNode;
}) {
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;
  const color = danger ? C.danger : C.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress && !right}
      style={({ pressed }) => [
        styles.settingRow,
        { backgroundColor: pressed && onPress ? C.surfaceSecondary : "transparent" },
      ]}
    >
      <View style={[styles.settingIcon, { backgroundColor: danger ? "rgba(239,68,68,0.12)" : C.surfaceSecondary }]}>
        <Feather name={icon as any} size={18} color={danger ? C.danger : C.tint} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingLabel, { color, fontFamily: "Inter_500Medium" }]}>
          {label}
        </Text>
        {value ? (
          <Text style={[styles.settingValue, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {value}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? (
        <Feather name="chevron-right" size={18} color={C.textTertiary} />
      ) : null)}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { logout, updateUser } = useAuth();
  const { user } = useAuthUser();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;

  const [editingName, setEditingName] = useState(false);
  const [newUsername, setNewUsername] = useState(user.username);
  const [savingName, setSavingName] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handleChangeAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Нет доступа", "Разрешите доступ к фотогалерее");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    const form = new FormData();
    form.append("file", {
      uri: asset.uri,
      name: asset.uri.split("/").pop() || "avatar.jpg",
      type: asset.mimeType || "image/jpeg",
    } as any);

    setUploadingAvatar(true);
    try {
      const res = await apiFormData<{ avatarUrl: string }>("/api/users/avatar", form, "PUT");
      updateUser({ ...user, avatarUrl: res.avatarUrl });
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveName = async () => {
    if (!newUsername.trim() || newUsername === user.username) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    try {
      const updated = await apiFetch<{ username: string }>("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({ username: newUsername.trim() }),
      });
      updateUser({ ...user, username: updated.username });
      setNewUsername(updated.username);
      setEditingName(false);
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) {
      Alert.alert("Ошибка", "Заполните все поля");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Ошибка", "Пароли не совпадают");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Ошибка", "Новый пароль должен быть не менее 6 символов");
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch("/api/users/password", {
        method: "PUT",
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      Alert.alert("Успешно", "Пароль изменён");
      setChangingPassword(false);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Выйти", "Вы уверены, что хотите выйти?", [
      {
        text: "Выйти",
        style: "destructive",
        onPress: async () => {
          await logout();
        },
      },
      { text: "Отмена", style: "cancel" },
    ]);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: C.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 100 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.avatarSection}>
        <Pressable
          onPress={handleChangeAvatar}
          disabled={uploadingAvatar}
          style={styles.avatarWrap}
        >
          {uploadingAvatar ? (
            <View style={[styles.avatarLoader, { backgroundColor: C.surfaceSecondary }]}>
              <ActivityIndicator color={C.tint} />
            </View>
          ) : (
            <Avatar url={user.avatarUrl} name={user.username} size={88} />
          )}
          <View style={[styles.cameraBtn, { backgroundColor: C.tint }]}>
            <Feather name="camera" size={14} color="#fff" />
          </View>
        </Pressable>

        {editingName ? (
          <View style={styles.editNameRow}>
            <TextInput
              style={[
                styles.nameInput,
                {
                  color: C.text,
                  backgroundColor: C.inputBackground,
                  borderColor: C.border,
                  fontFamily: "Inter_600SemiBold",
                },
              ]}
              value={newUsername}
              onChangeText={setNewUsername}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSaveName}
            />
            <Pressable
              onPress={handleSaveName}
              disabled={savingName}
              style={({ pressed }) => [
                styles.saveBtn,
                { backgroundColor: C.tint, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              {savingName ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={[styles.saveBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                  Сохранить
                </Text>
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setEditingName(true)} style={styles.nameRow}>
            <Text style={[styles.displayName, { color: C.text, fontFamily: "Inter_700Bold" }]}>
              {user.username}
            </Text>
            <Feather name="edit-2" size={15} color={C.textTertiary} />
          </Pressable>
        )}

        <Text style={[styles.email, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
          {user.email}
        </Text>

        <View style={[styles.encBadge, { backgroundColor: C.tint + "20" }]}>
          <Feather name="shield" size={12} color={C.tint} />
          <Text style={[styles.encText, { color: C.tint, fontFamily: "Inter_500Medium" }]}>
            Сквозное шифрование
          </Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
        <Text style={[styles.cardTitle, { color: C.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
          АККАУНТ
        </Text>
        <SettingRow
          icon="user"
          label="Имя пользователя"
          value={user.username}
          onPress={() => setEditingName(true)}
        />
        <View style={[styles.separator, { backgroundColor: C.border }]} />
        <SettingRow
          icon="mail"
          label="Email"
          value={user.email}
        />
        <View style={[styles.separator, { backgroundColor: C.border }]} />
        <SettingRow
          icon="lock"
          label="Изменить пароль"
          onPress={() => setChangingPassword(!changingPassword)}
        />
      </View>

      {changingPassword && (
        <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Text style={[styles.cardTitle, { color: C.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
            СМЕНА ПАРОЛЯ
          </Text>
          {[
            { placeholder: "Текущий пароль", value: oldPassword, onChange: setOldPassword },
            { placeholder: "Новый пароль", value: newPassword, onChange: setNewPassword },
            { placeholder: "Повторите пароль", value: confirmPassword, onChange: setConfirmPassword },
          ].map((field, i) => (
            <View key={i}>
              {i > 0 && <View style={[styles.separator, { backgroundColor: C.border }]} />}
              <View style={[styles.passwordInputRow, { backgroundColor: C.inputBackground }]}>
                <Feather name="lock" size={16} color={C.textTertiary} style={{ marginRight: 10 }} />
                <TextInput
                  style={[styles.passwordInput, { color: C.text, fontFamily: "Inter_400Regular" }]}
                  placeholder={field.placeholder}
                  placeholderTextColor={C.textTertiary}
                  secureTextEntry
                  value={field.value}
                  onChangeText={field.onChange}
                />
              </View>
            </View>
          ))}
          <View style={[styles.separator, { backgroundColor: C.border }]} />
          <Pressable
            onPress={handleChangePassword}
            disabled={savingPassword}
            style={({ pressed }) => [
              styles.passwordSaveBtn,
              { backgroundColor: C.tint, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            {savingPassword ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={[styles.passwordSaveBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                Сохранить пароль
              </Text>
            )}
          </Pressable>
        </View>
      )}

      <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
        <Text style={[styles.cardTitle, { color: C.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
          БЕЗОПАСНОСТЬ
        </Text>
        <View style={styles.settingRow}>
          <View style={[styles.settingIcon, { backgroundColor: C.surfaceSecondary }]}>
            <Feather name="shield" size={18} color={C.tint} />
          </View>
          <View style={styles.settingContent}>
            <Text style={[styles.settingLabel, { color: C.text, fontFamily: "Inter_500Medium" }]}>
              E2E шифрование
            </Text>
            <Text style={[styles.settingValue, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Всегда активно
            </Text>
          </View>
          <Feather name="check-circle" size={18} color={C.success} />
        </View>
        <View style={[styles.separator, { backgroundColor: C.border }]} />
        <View style={styles.settingRow}>
          <View style={[styles.settingIcon, { backgroundColor: C.surfaceSecondary }]}>
            <Feather name="key" size={18} color={C.tint} />
          </View>
          <View style={styles.settingContent}>
            <Text style={[styles.settingLabel, { color: C.text, fontFamily: "Inter_500Medium" }]}>
              Ключи шифрования
            </Text>
            <Text style={[styles.settingValue, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
              P-256 ECDH + AES-GCM
            </Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={handleLogout}
        style={({ pressed }) => [
          styles.logoutBtn,
          { borderColor: C.danger, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Feather name="log-out" size={18} color={C.danger} />
        <Text style={[styles.logoutText, { color: C.danger, fontFamily: "Inter_600SemiBold" }]}>
          Выйти из аккаунта
        </Text>
      </Pressable>

      <Text style={[styles.version, { color: C.textTertiary, fontFamily: "Inter_400Regular" }]}>
        Mates Messenger v1.0.0
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 16 },
  avatarSection: { alignItems: "center", gap: 8, paddingBottom: 8 },
  avatarWrap: { position: "relative", marginBottom: 4 },
  avatarLoader: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBtn: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  editNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  nameInput: {
    fontSize: 20,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 140,
    textAlign: "center",
  },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveBtnText: { color: "#fff", fontSize: 14 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  displayName: { fontSize: 22 },
  email: { fontSize: 14 },
  encBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 4,
  },
  encText: { fontSize: 12 },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  cardTitle: {
    fontSize: 11,
    letterSpacing: 0.6,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 14,
  },
  settingIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  settingContent: { flex: 1 },
  settingLabel: { fontSize: 15 },
  settingValue: { fontSize: 13, marginTop: 1 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 64 },
  passwordInputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  passwordInput: { flex: 1, fontSize: 15 },
  passwordSaveBtn: {
    marginHorizontal: 16,
    marginVertical: 12,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  passwordSaveBtnText: { color: "#fff", fontSize: 16 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  logoutText: { fontSize: 16 },
  version: { fontSize: 13, textAlign: "center", paddingBottom: 8 },
});
