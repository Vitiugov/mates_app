import React, { useState } from "react";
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
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { apiFetch } from "@/lib/api";
import { Avatar } from "@/components/Avatar";
import { useChat } from "@/context/ChatContext";

type UserResult = {
  id: number;
  username: string;
  avatarUrl: string | null;
};

export default function NewGroupScreen() {
  const { loadChats } = useChat();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;
  const [groupName, setGroupName] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [selected, setSelected] = useState<UserResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleSearch = async (q: string) => {
    setQuery(q);
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const data = await apiFetch<UserResult[]>(`/api/users/search?q=${encodeURIComponent(q.trim())}`);
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const toggleSelect = (user: UserResult) => {
    Haptics.selectionAsync();
    const isSelected = selected.some((u) => u.id === user.id);
    if (isSelected) {
      setSelected(selected.filter((u) => u.id !== user.id));
    } else {
      setSelected([...selected, user]);
    }
  };

  const handleCreate = async () => {
    if (!groupName.trim()) {
      Alert.alert("Ошибка", "Введите название группы");
      return;
    }
    if (selected.length < 1) {
      Alert.alert("Ошибка", "Выберите хотя бы одного участника");
      return;
    }
    setCreating(true);
    try {
      const chat = await apiFetch<{ id: number }>("/api/groups", {
        method: "POST",
        body: JSON.stringify({
          groupName: groupName.trim(),
          memberIds: selected.map((u) => u.id),
        }),
      });
      await loadChats();
      router.dismiss();
      router.push({ pathname: "/chat/[id]", params: { id: chat.id.toString() } });
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: C.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: C.border }]}>
        <Pressable
          onPress={() => router.dismiss()}
          style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="x" size={22} color={C.textSecondary} />
        </Pressable>
        <Text style={[styles.title, { color: C.text, fontFamily: "Inter_700Bold" }]}>
          Новая группа
        </Text>
        <Pressable
          onPress={handleCreate}
          disabled={creating}
          style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]}
        >
          {creating ? (
            <ActivityIndicator color={C.tint} size="small" />
          ) : (
            <Text style={[styles.createText, { color: C.tint, fontFamily: "Inter_600SemiBold" }]}>
              Создать
            </Text>
          )}
        </Pressable>
      </View>

      <View
        style={[
          styles.nameInput,
          { backgroundColor: C.inputBackground, borderColor: C.border },
        ]}
      >
        <Feather name="users" size={18} color={C.textTertiary} style={{ marginRight: 10 }} />
        <TextInput
          style={[styles.nameInputText, { color: C.text, fontFamily: "Inter_400Regular" }]}
          placeholder="Название группы"
          placeholderTextColor={C.textTertiary}
          value={groupName}
          onChangeText={setGroupName}
        />
      </View>

      {selected.length > 0 && (
        <View style={[styles.selectedWrap, { borderBottomColor: C.border }]}>
          <FlatList
            horizontal
            data={selected}
            keyExtractor={(u) => u.id.toString()}
            renderItem={({ item }) => (
              <Pressable
                style={styles.selectedItem}
                onPress={() => toggleSelect(item)}
              >
                <Avatar url={item.avatarUrl} name={item.username} size={48} />
                <View style={[styles.removeTag, { backgroundColor: C.danger }]}>
                  <Feather name="x" size={10} color="#fff" />
                </View>
                <Text style={[styles.selectedName, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]} numberOfLines={1}>
                  {item.username}
                </Text>
              </Pressable>
            )}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
          />
        </View>
      )}

      <View
        style={[
          styles.searchWrap,
          { backgroundColor: C.inputBackground, borderColor: C.border },
        ]}
      >
        <Feather name="search" size={16} color={C.textTertiary} style={{ marginRight: 8 }} />
        <TextInput
          style={[styles.searchInput, { color: C.text, fontFamily: "Inter_400Regular" }]}
          placeholder="Найти пользователя..."
          placeholderTextColor={C.textTertiary}
          autoCapitalize="none"
          value={query}
          onChangeText={handleSearch}
        />
        {searching && <ActivityIndicator color={C.tint} size="small" />}
      </View>

      <FlatList
        data={results}
        keyExtractor={(u) => u.id.toString()}
        renderItem={({ item }) => {
          const isSelected = selected.some((u) => u.id === item.id);
          return (
            <Pressable
              onPress={() => toggleSelect(item)}
              style={({ pressed }) => [
                styles.userRow,
                { backgroundColor: pressed ? C.surfaceSecondary : "transparent" },
              ]}
            >
              <Avatar url={item.avatarUrl} name={item.username} size={46} />
              <Text style={[styles.userName, { color: C.text, fontFamily: "Inter_500Medium" }]}>
                {item.username}
              </Text>
              <View
                style={[
                  styles.checkCircle,
                  {
                    backgroundColor: isSelected ? C.tint : "transparent",
                    borderColor: isSelected ? C.tint : C.border,
                  },
                ]}
              >
                {isSelected && <Feather name="check" size={14} color="#fff" />}
              </View>
            </Pressable>
          );
        }}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18 },
  createText: { fontSize: 16 },
  nameInput: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  nameInputText: { flex: 1, fontSize: 15 },
  selectedWrap: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  selectedItem: { alignItems: "center", gap: 4, position: "relative" },
  removeTag: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedName: { fontSize: 11, maxWidth: 52, textAlign: "center" },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 15 },
  list: { paddingHorizontal: 16 },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
  },
  userName: { flex: 1, fontSize: 16 },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
