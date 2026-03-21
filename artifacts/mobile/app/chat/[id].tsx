import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useChat, type DecryptedMessage } from "@/context/ChatContext";
import { useAuthUser } from "@/context/AuthContext";
import Colors from "@/constants/colors";
import { Avatar } from "@/components/Avatar";
import { BASE_URL, apiFormData } from "@/lib/api";

function formatMsgTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

type MessageBubbleProps = {
  msg: DecryptedMessage;
  isOwn: boolean;
  onLongPress: (msg: DecryptedMessage) => void;
};

function MessageBubble({ msg, isOwn, onLongPress }: MessageBubbleProps) {
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;

  const bubbleBg = isOwn ? C.messageOutgoing : C.messageIncoming;
  const textColor = isOwn ? C.messageOutgoingText : C.messageIncomingText;

  let attachmentUrls: string[] = [];
  if (msg.attachmentUrl) {
    if (msg.attachmentType === "images") {
      try {
        attachmentUrls = JSON.parse(msg.attachmentUrl);
      } catch {
        attachmentUrls = [msg.attachmentUrl];
      }
    } else {
      attachmentUrls = [msg.attachmentUrl];
    }
  }

  return (
    <Pressable
      onLongPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onLongPress(msg);
      }}
      style={[styles.bubbleRow, isOwn ? styles.bubbleRowOwn : styles.bubbleRowOther]}
    >
      {!isOwn && (
        <Avatar
          url={msg.senderAvatarUrl}
          name={msg.senderUsername}
          size={32}
        />
      )}
      <View
        style={[
          styles.bubble,
          { backgroundColor: bubbleBg },
          isOwn ? styles.bubbleOwn : styles.bubbleOther,
          msg.pending ? { opacity: 0.6 } : {},
        ]}
      >
        {!isOwn && (
          <Text style={[styles.senderName, { color: C.tint }]}>
            {msg.senderUsername}
          </Text>
        )}
        {attachmentUrls.map((url, i) => (
          <Image
            key={i}
            source={{ uri: url.startsWith("http") ? url : `${BASE_URL}${url}` }}
            style={styles.attachImg}
            resizeMode="cover"
          />
        ))}
        {msg.content ? (
          <Text style={[styles.msgText, { color: textColor }]}>{msg.content}</Text>
        ) : null}
        <View style={styles.msgMeta}>
          {msg.isEdited && (
            <Text style={[styles.editedTag, { color: isOwn ? "rgba(255,255,255,0.7)" : C.textTertiary }]}>
              изм.
            </Text>
          )}
          <Text style={[styles.msgTime, { color: isOwn ? "rgba(255,255,255,0.7)" : C.textTertiary }]}>
            {formatMsgTime(msg.sentAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chatId = parseInt(id, 10);
  const { chats, messages, loadMessages, loadMoreMessages, hasMore, sendMessage, deleteMessage, joinChat, joinedChats, onlineUsers, markRead } = useChat();
  const { user } = useAuthUser();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;
  const inputRef = useRef<TextInput>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const chat = chats.find((c) => c.id === chatId);
  const chatMessages = messages[chatId] || [];

  const otherMember =
    chat && !chat.isGroup
      ? chat.members.find((m) => m.userId !== user.id)
      : null;

  const displayName = chat?.isGroup
    ? chat.groupName || "Группа"
    : otherMember?.username || "Чат";

  const isOtherOnline =
    !chat?.isGroup && otherMember
      ? onlineUsers.has(otherMember.userId)
      : false;

  useEffect(() => {
    loadMessages(chatId);
    markRead(chatId);
  }, [chatId]);

  useEffect(() => {
    if (!joinedChats.has(chatId)) {
      joinChat(chatId);
    }
  }, [chatId, joinedChats]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setText("");
    setSending(true);
    try {
      await sendMessage(chatId, trimmed);
    } catch (e: any) {
      Alert.alert("Ошибка", e.message);
      setText(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Нет доступа", "Разрешите доступ к галерее");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (result.canceled) return;

    setUploadingImage(true);
    try {
      const form = new FormData();
      for (const asset of result.assets) {
        const uri = asset.uri;
        const name = uri.split("/").pop() || "image.jpg";
        const type = asset.mimeType || "image/jpeg";
        form.append("files", { uri, name, type } as any);
      }
      const res = await apiFormData<{ urls: string[] }>("/api/attachments/images", form);
      const urlsJson = JSON.stringify(res.urls);
      await sendMessage(chatId, "", urlsJson, "images");
    } catch (e: any) {
      Alert.alert("Ошибка загрузки", e.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleLongPress = (msg: DecryptedMessage) => {
    if (msg.senderId !== user.id) return;
    Alert.alert("Сообщение", undefined, [
      {
        text: "Удалить",
        style: "destructive",
        onPress: () => deleteMessage(msg.id, chatId),
      },
      { text: "Отмена", style: "cancel" },
    ]);
  };

  const handleLoadMore = async () => {
    if (!hasMore[chatId] || loadingMore) return;
    setLoadingMore(true);
    await loadMoreMessages(chatId);
    setLoadingMore(false);
  };

  const renderItem = useCallback(
    ({ item }: { item: DecryptedMessage }) => (
      <MessageBubble
        msg={item}
        isOwn={item.senderId === user.id}
        onLongPress={handleLongPress}
      />
    ),
    [user.id]
  );

  return (
    <View style={[styles.root, { backgroundColor: C.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top,
            backgroundColor: C.headerBackground,
            borderBottomColor: C.headerBorder,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="arrow-left" size={22} color={C.tint} />
        </Pressable>

        <Pressable
          style={styles.headerCenter}
          onPress={() => {
            if (chat?.isGroup) {
              router.push({ pathname: "/group-info/[id]", params: { id: chatId.toString() } });
            }
          }}
        >
          <Avatar
            url={chat?.isGroup ? chat.avatarUrl : otherMember?.avatarUrl ?? null}
            name={displayName}
            size={36}
          />
          <View style={styles.headerText}>
            <Text style={[styles.headerName, { color: C.text }]} numberOfLines={1}>
              {displayName}
            </Text>
            {!chat?.isGroup && (
              <Text style={[styles.headerStatus, { color: isOtherOnline ? C.online : C.textTertiary }]}>
                {isOtherOnline ? "в сети" : "не в сети"}
              </Text>
            )}
          </View>
        </Pressable>

        {chat?.isGroup && (
          <Pressable
            onPress={() =>
              router.push({ pathname: "/group-info/[id]", params: { id: chatId.toString() } })
            }
            style={({ pressed }) => [styles.infoBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="info" size={20} color={C.tint} />
          </Pressable>
        )}
      </View>

      <FlatList
        data={chatMessages}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        inverted
        contentContainerStyle={[
          styles.msgList,
          { paddingBottom: 8 },
        ]}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <View
          style={[
            styles.inputBar,
            {
              paddingBottom: insets.bottom + 8,
              backgroundColor: C.surface,
              borderTopColor: C.border,
            },
          ]}
        >
          <Pressable
            onPress={handlePickImage}
            disabled={uploadingImage}
            style={({ pressed }) => [styles.attachBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="image" size={22} color={C.tint} />
          </Pressable>

          <View
            style={[
              styles.textInputWrap,
              { backgroundColor: C.inputBackground, borderColor: C.border },
            ]}
          >
            <TextInput
              ref={inputRef}
              style={[styles.textInput, { color: C.text, fontFamily: "Inter_400Regular" }]}
              placeholder="Сообщение..."
              placeholderTextColor={C.textTertiary}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={2000}
              returnKeyType="default"
            />
          </View>

          <Pressable
            onPress={handleSend}
            disabled={!text.trim() || sending}
            style={({ pressed }) => [
              styles.sendBtn,
              { backgroundColor: text.trim() ? C.tint : C.border, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Feather name="send" size={18} color={text.trim() ? "#fff" : C.textTertiary} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  backBtn: { padding: 8 },
  headerCenter: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  headerText: { flex: 1 },
  headerName: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  headerStatus: { fontSize: 12, fontFamily: "Inter_400Regular" },
  infoBtn: { padding: 8 },
  msgList: { flexGrow: 1, paddingHorizontal: 12, paddingTop: 8 },
  bubbleRow: { flexDirection: "row", marginVertical: 2, gap: 8 },
  bubbleRowOwn: { justifyContent: "flex-end" },
  bubbleRowOther: { justifyContent: "flex-start", alignItems: "flex-end" },
  bubble: {
    maxWidth: "75%",
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  bubbleOwn: { borderBottomRightRadius: 4 },
  bubbleOther: { borderBottomLeftRadius: 4 },
  senderName: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  attachImg: {
    width: 200,
    height: 150,
    borderRadius: 10,
    marginBottom: 4,
  },
  msgText: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 20 },
  msgMeta: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end" },
  editedTag: { fontSize: 11, fontFamily: "Inter_400Regular" },
  msgTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  attachBtn: { padding: 6, marginBottom: 4 },
  textInputWrap: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === "ios" ? 10 : 6,
    maxHeight: 120,
  },
  textInput: { fontSize: 15, maxHeight: 100 },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
});
