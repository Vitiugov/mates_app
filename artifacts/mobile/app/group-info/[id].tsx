import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Colors from "@/constants/colors";
import { apiFetch, apiFormData } from "@/lib/api";
import { Avatar } from "@/components/Avatar";
import { useAuthUser } from "@/context/AuthContext";
import { useChat } from "@/context/ChatContext";

type GroupMember = {
  userId: number;
  username: string;
  avatarUrl: string | null;
  role: string;
};

type GroupInfo = {
  id: number;
  groupName: string;
  avatarUrl: string | null;
  creatorId: number | null;
  members: GroupMember[];
};

type SearchUser = {
  id: number;
  username: string;
  avatarUrl: string | null;
};

export default function GroupInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chatId = parseInt(id, 10);
  const { user } = useAuthUser();
  const { loadChats } = useChat();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;

  const [group, setGroup] = useState<GroupInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);

  const isAdmin = group?.members.find((m) => m.userId === user.id)?.role === "admin";

  useEffect(() => {
    loadGroup();
  }, [chatId]);

  const loadGroup = async () => {
    try {
      const data = await apiFetch<GroupInfo>(`/api/groups/${chatId}`);
      setGroup(data);
      setNewName(data.groupName);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const handleRename = async () => {
    if (!newName.trim() || newName === group?.groupName) {
      setRenaming(false);
      return;
    }
    try {
      await apiFetch(`/api/groups/${chatId}`, {
        method: "PATCH",
        body: JSON.stringify({ groupName: newName.trim() }),
      });
      setGroup((prev) => prev ? { ...prev, groupName: newName.trim() } : prev);
      loadChats();
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    } finally {
      setRenaming(false);
    }
  };

  const handleChangeAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Нет доступа", "Разрешите доступ к галерее");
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
    try {
      const res = await apiFormData<{ avatarUrl: string }>(`/api/groups/${chatId}/avatar`, form, "PUT");
      setGroup((prev) => prev ? { ...prev, avatarUrl: res.avatarUrl } : prev);
      loadChats();
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    }
  };

  const handleSearchUser = async (q: string) => {
    setSearchQuery(q);
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const data = await apiFetch<SearchUser[]>(`/api/users/search?q=${encodeURIComponent(q)}`);
      const memberIds = new Set(group?.members.map((m) => m.userId));
      setSearchResults(data.filter((u) => !memberIds.has(u.id)));
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleAddMember = async (userId: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await apiFetch(`/api/groups/${chatId}/members`, {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setSearchQuery("");
      setSearchResults([]);
      await loadGroup();
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    }
  };

  const handleRemoveMember = (memberId: number, username: string) => {
    Alert.alert("Удалить участника", `Удалить ${username} из группы?`, [
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/groups/${chatId}/members/${memberId}`, { method: "DELETE" });
            await loadGroup();
          } catch (e: any) {
            Alert.alert("Ошибка", e.message);
          }
        },
      },
      { text: "Отмена", style: "cancel" },
    ]);
  };

  const handleLeave = () => {
    Alert.alert("Покинуть группу?", undefined, [
      {
        text: "Покинуть",
        style: "destructive",
        onPress: async () => {
          try {
            await apiFetch(`/api/groups/${chatId}/leave`, { method: "POST" });
            await loadChats();
            router.replace("/(tabs)");
          } catch (e: any) {
            Alert.alert("Ошибка", e.message);
          }
        },
      },
      { text: "Отмена", style: "cancel" },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: C.background }]}>
        <ActivityIndicator color={C.tint} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: C.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, backgroundColor: C.headerBackground, borderBottomColor: C.headerBorder },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="arrow-left" size={22} color={C.tint} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: C.text, fontFamily: "Inter_600SemiBold" }]}>
          Информация о группе
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={group?.members ?? []}
        keyExtractor={(m) => m.userId.toString()}
        ListHeaderComponent={
          <>
            <View style={styles.avatarSection}>
              <Pressable onPress={isAdmin ? handleChangeAvatar : undefined}>
                <Avatar url={group?.avatarUrl ?? null} name={group?.groupName ?? ""} size={90} />
                {isAdmin && (
                  <View style={[styles.editAvatarBadge, { backgroundColor: C.tint }]}>
                    <Feather name="camera" size={14} color="#fff" />
                  </View>
                )}
              </Pressable>

              {renaming ? (
                <View style={[styles.nameInput, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <TextInput
                    style={[styles.nameInputText, { color: C.text, fontFamily: "Inter_500Medium" }]}
                    value={newName}
                    onChangeText={setNewName}
                    autoFocus
                    onBlur={handleRename}
                    onSubmitEditing={handleRename}
                  />
                </View>
              ) : (
                <Pressable onPress={isAdmin ? () => setRenaming(true) : undefined}>
                  <Text style={[styles.groupName, { color: C.text, fontFamily: "Inter_700Bold" }]}>
                    {group?.groupName}
                    {isAdmin && (
                      <Text style={{ color: C.textTertiary }}> ✎</Text>
                    )}
                  </Text>
                </Pressable>
              )}

              <Text style={[styles.memberCount, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
                {group?.members.length} участников
              </Text>
            </View>

            {isAdmin && (
              <View style={[styles.searchSection, { borderTopColor: C.border }]}>
                <Text style={[styles.sectionTitle, { color: C.textSecondary, fontFamily: "Inter_600SemiBold" }]}>
                  ДОБАВИТЬ УЧАСТНИКА
                </Text>
                <View style={[styles.searchWrap, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <Feather name="search" size={15} color={C.textTertiary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={[{ flex: 1, color: C.text, fontSize: 15, fontFamily: "Inter_400Regular" }]}
                    placeholder="Поиск пользователей"
                    placeholderTextColor={C.textTertiary}
                    value={searchQuery}
                    onChangeText={handleSearchUser}
                    autoCapitalize="none"
                  />
                  {searching && <ActivityIndicator color={C.tint} size="small" />}
                </View>
                {searchResults.map((u) => (
                  <Pressable
                    key={u.id}
                    onPress={() => handleAddMember(u.id)}
                    style={({ pressed }) => [
                      styles.searchResultRow,
                      { backgroundColor: pressed ? C.surfaceSecondary : "transparent" },
                    ]}
                  >
                    <Avatar url={u.avatarUrl} name={u.username} size={38} />
                    <Text style={[{ flex: 1, color: C.text, fontSize: 15, fontFamily: "Inter_500Medium" }]}>
                      {u.username}
                    </Text>
                    <Feather name="user-plus" size={18} color={C.tint} />
                  </Pressable>
                ))}
              </View>
            )}

            <Text style={[styles.sectionTitle, { color: C.textSecondary, fontFamily: "Inter_600SemiBold", marginHorizontal: 20, marginTop: 20, marginBottom: 8 }]}>
              УЧАСТНИКИ
            </Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.memberRow}>
            <Avatar url={item.avatarUrl} name={item.username} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.memberName, { color: C.text, fontFamily: "Inter_500Medium" }]}>
                {item.username}
                {item.userId === user.id ? " (Вы)" : ""}
              </Text>
              {item.role === "admin" && (
                <Text style={[{ fontSize: 12, color: C.tint, fontFamily: "Inter_400Regular" }]}>
                  Администратор
                </Text>
              )}
            </View>
            {isAdmin && item.userId !== user.id && (
              <Pressable
                onPress={() => handleRemoveMember(item.userId, item.username)}
                style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1, padding: 8 }]}
              >
                <Feather name="user-minus" size={18} color={C.danger} />
              </Pressable>
            )}
          </View>
        )}
        ListFooterComponent={
          <Pressable
            onPress={handleLeave}
            style={({ pressed }) => [
              styles.leaveBtn,
              { borderColor: C.danger, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Feather name="log-out" size={18} color={C.danger} />
            <Text style={[styles.leaveText, { color: C.danger, fontFamily: "Inter_500Medium" }]}>
              Покинуть группу
            </Text>
          </Pressable>
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 8 },
  headerTitle: { fontSize: 17 },
  avatarSection: { alignItems: "center", paddingTop: 28, paddingBottom: 20, gap: 8 },
  editAvatarBadge: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  nameInput: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
    minWidth: 180,
  },
  nameInputText: { fontSize: 20, textAlign: "center" },
  groupName: { fontSize: 22, textAlign: "center" },
  memberCount: { fontSize: 14 },
  searchSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  sectionTitle: { fontSize: 12, letterSpacing: 0.5 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchResultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
    marginTop: 4,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 12,
  },
  memberName: { fontSize: 16 },
  leaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  leaveText: { fontSize: 16 },
});
