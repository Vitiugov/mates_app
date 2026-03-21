import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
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
import { useChat, type Chat } from "@/context/ChatContext";
import { useAuthUser } from "@/context/AuthContext";
import Colors from "@/constants/colors";
import { Avatar } from "@/components/Avatar";

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  } else if (diffDays === 1) {
    return "Вчера";
  } else if (diffDays < 7) {
    const days = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
    return days[d.getDay()];
  } else {
    return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
  }
}

function ChatItem({
  chat,
  myUserId,
  onlineUsers,
}: {
  chat: Chat;
  myUserId: number;
  onlineUsers: Set<number>;
}) {
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;

  const otherMember = chat.isGroup
    ? null
    : chat.members.find((m) => m.userId !== myUserId);

  const isOnline =
    !chat.isGroup && otherMember
      ? onlineUsers.has(otherMember.userId)
      : false;

  const displayName = chat.isGroup
    ? chat.groupName || "Группа"
    : otherMember?.username || "Чат";

  const avatarUrl = chat.isGroup
    ? chat.avatarUrl
    : otherMember?.avatarUrl ?? null;

  const lastMsg = chat.lastMessage;
  const lastMsgText = lastMsg
    ? lastMsg.attachmentUrl
      ? "📎 Вложение"
      : lastMsg.content || ""
    : "";

  const timeStr = lastMsg
    ? formatTime(lastMsg.sentAt)
    : formatTime(chat.createdAt);

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/chat/[id]", params: { id: chat.id.toString() } });
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.chatItem,
        { backgroundColor: pressed ? C.surfaceSecondary : "transparent" },
      ]}
      onPress={handlePress}
    >
      <View style={styles.avatarWrap}>
        <Avatar url={avatarUrl} name={displayName} size={52} />
        {isOnline && (
          <View
            style={[
              styles.onlineDot,
              { backgroundColor: C.online, borderColor: C.background },
            ]}
          />
        )}
        {chat.isGroup && (
          <View
            style={[styles.groupBadge, { backgroundColor: C.tint }]}
          >
            <Feather name="users" size={9} color="#fff" />
          </View>
        )}
      </View>

      <View style={styles.chatInfo}>
        <View style={styles.chatHeader}>
          <Text
            style={[styles.chatName, { color: C.text }]}
            numberOfLines={1}
          >
            {displayName}
          </Text>
          <Text style={[styles.timeText, { color: C.textTertiary }]}>
            {timeStr}
          </Text>
        </View>
        <Text
          style={[styles.lastMsg, { color: C.textSecondary }]}
          numberOfLines={1}
        >
          {lastMsgText || "Нет сообщений"}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ChatsScreen() {
  const { chats, chatsLoading, loadChats, onlineUsers } = useChat();
  const { user } = useAuthUser();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadChats();
  }, []);

  const filtered = search.trim()
    ? chats.filter((c) => {
        const name = c.isGroup
          ? c.groupName || ""
          : c.members.find((m) => m.userId !== user.id)?.username || "";
        return name.toLowerCase().includes(search.toLowerCase());
      })
    : chats;

  const renderItem = useCallback(
    ({ item }: { item: Chat }) => (
      <ChatItem chat={item} myUserId={user.id} onlineUsers={onlineUsers} />
    ),
    [user.id, onlineUsers]
  );

  return (
    <View style={[styles.root, { backgroundColor: C.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            backgroundColor: C.headerBackground,
            borderBottomColor: C.headerBorder,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: C.text }]}>Mates</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/new-group");
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Feather name="users" size={22} color={C.tint} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/new-chat");
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Feather name="edit" size={22} color={C.tint} />
          </Pressable>
        </View>
      </View>

      <View
        style={[
          styles.searchWrap,
          { backgroundColor: C.inputBackground, borderColor: C.border },
        ]}
      >
        <Feather name="search" size={16} color={C.textTertiary} style={{ marginRight: 8 }} />
        <TextInput
          style={[styles.searchInput, { color: C.text }]}
          placeholder="Поиск"
          placeholderTextColor={C.textTertiary}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}>
            <Feather name="x" size={16} color={C.textTertiary} />
          </Pressable>
        )}
      </View>

      {chatsLoading && chats.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.tint} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 90 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={chatsLoading}
              onRefresh={loadChats}
              tintColor={C.tint}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Feather name="message-circle" size={48} color={C.textTertiary} />
              <Text style={[styles.emptyText, { color: C.textSecondary }]}>
                {search ? "Ничего не найдено" : "Нет чатов"}
              </Text>
              {!search && (
                <Text style={[styles.emptySubtext, { color: C.textTertiary }]}>
                  Нажмите ✏️ чтобы начать общение
                </Text>
              )}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
  },
  headerActions: { flexDirection: "row", gap: 4 },
  iconBtn: { padding: 8 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  list: { paddingTop: 4 },
  chatItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  avatarWrap: { position: "relative" },
  onlineDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
  groupBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  chatInfo: { flex: 1 },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  chatName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
    marginRight: 8,
  },
  timeText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  lastMsg: { fontSize: 14, fontFamily: "Inter_400Regular" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 17, fontFamily: "Inter_500Medium" },
  emptySubtext: { fontSize: 14, fontFamily: "Inter_400Regular" },
});
