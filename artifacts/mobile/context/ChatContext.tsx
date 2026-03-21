import AsyncStorage from "@react-native-async-storage/async-storage";
import * as signalR from "@microsoft/signalr";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { apiFetch, BASE_URL, SIGNALR_URL } from "@/lib/api";
import {
  decryptMessage,
  deriveSharedKey,
  encryptMessage,
  importPublicKey,
} from "@/lib/crypto";
import { useAuth } from "./AuthContext";

export type ChatMember = {
  userId: number;
  username: string;
  avatarUrl: string | null;
  role: string;
};

export type Chat = {
  id: number;
  isGroup: boolean;
  groupName: string | null;
  avatarUrl: string | null;
  creatorId: number | null;
  createdAt: string;
  members: ChatMember[];
  lastMessage?: DecryptedMessage | null;
};

export type RawMessage = {
  id: number;
  senderId: number;
  senderUsername: string;
  senderAvatarUrl: string | null;
  chatId?: number;
  encryptedContent: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  isEdited: boolean;
  sentAt: string;
};

export type DecryptedMessage = {
  id: number;
  senderId: number;
  senderUsername: string;
  senderAvatarUrl: string | null;
  chatId?: number;
  content: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  isEdited: boolean;
  sentAt: string;
  pending?: boolean;
};

type PublicKeyCache = Record<number, Uint8Array>;

type ChatContextValue = {
  chats: Chat[];
  chatsLoading: boolean;
  loadChats: () => Promise<void>;
  messages: Record<number, DecryptedMessage[]>;
  loadMessages: (chatId: number) => Promise<void>;
  loadMoreMessages: (chatId: number) => Promise<void>;
  hasMore: Record<number, boolean>;
  sendMessage: (
    chatId: number,
    text: string,
    attachmentUrl?: string,
    attachmentType?: string
  ) => Promise<void>;
  deleteMessage: (messageId: number, chatId: number) => Promise<void>;
  markRead: (chatId: number) => Promise<void>;
  connection: signalR.HubConnection | null;
  joinedChats: Set<number>;
  joinChat: (chatId: number) => Promise<void>;
  onlineUsers: Set<number>;
};

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { state } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatsLoading, setChatsLoading] = useState(false);
  const [messages, setMessages] = useState<Record<number, DecryptedMessage[]>>(
    {}
  );
  const [hasMore, setHasMore] = useState<Record<number, boolean>>({});
  const [connection, setConnection] = useState<signalR.HubConnection | null>(
    null
  );
  const [joinedChats, setJoinedChats] = useState<Set<number>>(new Set());
  const [onlineUsers, setOnlineUsers] = useState<Set<number>>(new Set());
  const publicKeyCache = useRef<PublicKeyCache>({});
  const connectionRef = useRef<signalR.HubConnection | null>(null);

  const isAuth = state.status === "authenticated";
  const token = isAuth ? state.token : null;
  const privateKey = isAuth ? state.privateKey : null;
  const myUserId = isAuth ? state.user.id : null;

  const getPublicKey = useCallback(
    async (userId: number): Promise<Uint8Array | null> => {
      if (publicKeyCache.current[userId]) {
        return publicKeyCache.current[userId];
      }
      try {
        const res = await apiFetch<{ publicKey: string }>(
          `/api/users/${userId}/publickey`
        );
        const key = await importPublicKey(res.publicKey);
        publicKeyCache.current[userId] = key;
        return key;
      } catch {
        return null;
      }
    },
    []
  );

  const decryptMsg = useCallback(
    async (
      raw: RawMessage,
      chatId: number,
      chat?: Chat
    ): Promise<DecryptedMessage> => {
      const base: Omit<DecryptedMessage, "content"> = {
        id: raw.id,
        senderId: raw.senderId,
        senderUsername: raw.senderUsername,
        senderAvatarUrl: raw.senderAvatarUrl,
        chatId: raw.chatId ?? chatId,
        attachmentUrl: raw.attachmentUrl,
        attachmentType: raw.attachmentType,
        isEdited: raw.isEdited,
        sentAt: raw.sentAt,
      };

      if (!privateKey || !myUserId || !raw.encryptedContent) {
        return { ...base, content: raw.encryptedContent || "" };
      }

      try {
        let otherUserId: number;
        if (raw.senderId === myUserId) {
          const currentChats = chats.length > 0 ? chats : [];
          const targetChat = currentChats.find((c) => c.id === chatId);
          if (targetChat && !targetChat.isGroup) {
            const other = targetChat.members.find(
              (m) => m.userId !== myUserId
            );
            otherUserId = other?.userId ?? raw.senderId;
          } else {
            otherUserId = raw.senderId;
          }
        } else {
          otherUserId = raw.senderId;
        }

        const theirPublicKey = await getPublicKey(otherUserId);
        if (!theirPublicKey) {
          return { ...base, content: "[encrypted]" };
        }
        const sharedKey = await deriveSharedKey(privateKey, theirPublicKey);
        const content = await decryptMessage(raw.encryptedContent, sharedKey);
        return { ...base, content };
      } catch {
        return { ...base, content: "[encrypted]" };
      }
    },
    [privateKey, myUserId, getPublicKey, chats]
  );

  const loadChats = useCallback(async () => {
    if (!isAuth) return;
    setChatsLoading(true);
    try {
      const data = await apiFetch<Chat[]>("/api/chats");
      setChats(data);
    } catch {
    } finally {
      setChatsLoading(false);
    }
  }, [isAuth]);

  const loadMessages = useCallback(
    async (chatId: number) => {
      if (!isAuth) return;
      try {
        const data = await apiFetch<{
          messages: RawMessage[];
          hasMore: boolean;
        }>(`/api/messages/${chatId}`);

        const decrypted = await Promise.all(
          data.messages.map((m) => decryptMsg(m, chatId))
        );

        setMessages((prev) => ({ ...prev, [chatId]: decrypted.reverse() }));
        setHasMore((prev) => ({ ...prev, [chatId]: data.hasMore }));
      } catch {}
    },
    [isAuth, decryptMsg]
  );

  const loadMoreMessages = useCallback(
    async (chatId: number) => {
      if (!isAuth) return;
      const current = messages[chatId] || [];
      if (current.length === 0) return;
      const oldestId = current[0].id;
      try {
        const data = await apiFetch<{
          messages: RawMessage[];
          hasMore: boolean;
        }>(`/api/messages/${chatId}?before=${oldestId}`);

        const decrypted = await Promise.all(
          data.messages.map((m) => decryptMsg(m, chatId))
        );

        setMessages((prev) => ({
          ...prev,
          [chatId]: [...decrypted.reverse(), ...(prev[chatId] || [])],
        }));
        setHasMore((prev) => ({ ...prev, [chatId]: data.hasMore }));
      } catch {}
    },
    [isAuth, messages, decryptMsg]
  );

  const joinChat = useCallback(
    async (chatId: number) => {
      if (!connectionRef.current || joinedChats.has(chatId)) return;
      try {
        await connectionRef.current.invoke("JoinChat", chatId);
        setJoinedChats((prev) => new Set([...prev, chatId]));
      } catch {}
    },
    [joinedChats]
  );

  const sendMessage = useCallback(
    async (
      chatId: number,
      text: string,
      attachmentUrl?: string,
      attachmentType?: string
    ) => {
      if (!connectionRef.current || !privateKey || !myUserId) return;

      const currentChats = chats;
      const chat = currentChats.find((c) => c.id === chatId);
      let recipientId: number = myUserId;

      if (chat && !chat.isGroup) {
        const other = chat.members.find((m) => m.userId !== myUserId);
        if (other) recipientId = other.userId;
      } else {
        recipientId = myUserId;
      }

      const theirPublicKey = await getPublicKey(recipientId);
      if (!theirPublicKey) throw new Error("Cannot get recipient public key");

      const sharedKey = await deriveSharedKey(privateKey, theirPublicKey);
      const encryptedContent = await encryptMessage(text, sharedKey);

      await connectionRef.current.invoke(
        "SendMessage",
        chatId,
        encryptedContent,
        attachmentUrl ?? null,
        attachmentType ?? null
      );
    },
    [chats, privateKey, myUserId, getPublicKey]
  );

  const deleteMessage = useCallback(
    async (messageId: number, chatId: number) => {
      if (!connectionRef.current) return;
      await connectionRef.current.invoke("DeleteMessage", messageId, chatId);
    },
    []
  );

  const markRead = useCallback(async (chatId: number) => {
    try {
      await apiFetch(`/api/chats/${chatId}/read`, { method: "POST" });
    } catch {}
  }, []);

  useEffect(() => {
    if (!isAuth || !token) return;

    const conn = new signalR.HubConnectionBuilder()
      .withUrl(`${SIGNALR_URL}?access_token=${token}`)
      .withAutomaticReconnect()
      .build();

    conn.on("OnlineUsers", (userIds: number[]) => {
      setOnlineUsers(new Set(userIds));
    });

    conn.on("UserOnline", (userId: number) => {
      setOnlineUsers((prev) => new Set([...prev, userId]));
    });

    conn.on("UserOffline", (userId: number) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    });

    conn.on(
      "ReceiveMessage",
      async (raw: RawMessage & { chatId: number }) => {
        const decrypted = await decryptMsg(raw, raw.chatId);
        setMessages((prev) => ({
          ...prev,
          [raw.chatId]: [...(prev[raw.chatId] || []), decrypted],
        }));
        setChats((prev) =>
          prev.map((c) =>
            c.id === raw.chatId ? { ...c, lastMessage: decrypted } : c
          )
        );
      }
    );

    conn.on("MessageDeleted", (messageId: number, chatId: number) => {
      setMessages((prev) => ({
        ...prev,
        [chatId]: (prev[chatId] || []).filter((m) => m.id !== messageId),
      }));
    });

    conn.on("ChatCreated", () => {
      loadChats();
    });

    connectionRef.current = conn;
    setConnection(conn);

    conn.start().catch(() => {});

    return () => {
      conn.stop();
      connectionRef.current = null;
    };
  }, [isAuth, token]);

  return (
    <ChatContext.Provider
      value={{
        chats,
        chatsLoading,
        loadChats,
        messages,
        loadMessages,
        loadMoreMessages,
        hasMore,
        sendMessage,
        deleteMessage,
        markRead,
        connection,
        joinedChats,
        joinChat,
        onlineUsers,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be inside ChatProvider");
  return ctx;
}
