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

export default function NewChatScreen() {
  const { loadChats } = useChat();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState<number | null>(null);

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

  const handleSelectUser = async (user: UserResult) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCreating(user.id);
    try {
      const chat = await apiFetch<{ id: number; isGroup: boolean }>("/api/chats/private", {
        method: "POST",
        body: JSON.stringify({ targetUserId: user.id }),
      });
      await loadChats();
      router.dismiss();
      router.push({ pathname: "/chat/[id]", params: { id: chat.id.toString() } });
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
    } finally {
      setCreating(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: C.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderBottomColor: C.border }]}>
        <Text style={[styles.title, { color: C.text, fontFamily: "Inter_700Bold" }]}>
          Новый чат
        </Text>
        <Pressable
          onPress={() => router.dismiss()}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="x" size={22} color={C.textSecondary} />
        </Pressable>
      </View>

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
          autoFocus
          value={query}
          onChangeText={handleSearch}
        />
        {searching && <ActivityIndicator color={C.tint} size="small" />}
      </View>

      <FlatList
        data={results}
        keyExtractor={(u) => u.id.toString()}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => handleSelectUser(item)}
            disabled={creating === item.id}
            style={({ pressed }) => [
              styles.userRow,
              { backgroundColor: pressed ? C.surfaceSecondary : "transparent" },
            ]}
          >
            <Avatar url={item.avatarUrl} name={item.username} size={46} />
            <Text style={[styles.userName, { color: C.text, fontFamily: "Inter_500Medium" }]}>
              {item.username}
            </Text>
            {creating === item.id && <ActivityIndicator color={C.tint} size="small" />}
          </Pressable>
        )}
        ListEmptyComponent={
          query.length >= 2 && !searching ? (
            <View style={styles.emptyWrap}>
              <Feather name="user-x" size={40} color={C.textTertiary} />
              <Text style={[styles.emptyText, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
                Пользователи не найдены
              </Text>
            </View>
          ) : query.length < 2 ? (
            <View style={styles.emptyWrap}>
              <Feather name="search" size={40} color={C.textTertiary} />
              <Text style={[styles.emptyText, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
                Введите минимум 2 символа
              </Text>
            </View>
          ) : null
        }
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
  title: { fontSize: 20 },
  closeBtn: { padding: 4 },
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
  emptyWrap: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15 },
});
