
import { create } from "zustand";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "./useAuthStore";

export const useChatStore = create((set, get) => ({
  messages: [],
  users: [],
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,
  isUserTyping: false,

  getUsers: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/users");
      set({ users: res.data });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load users");
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessages: async (userId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axiosInstance.get(`/messages/${userId}`);
      set({ messages: res.data });
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load messages");
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser } = get();

    try {
      const res = await axiosInstance.post(
        `/messages/send/${selectedUser._id}`,
        messageData
      );

      set((state) => {
        const updatedUsers = [
          selectedUser,
          ...state.users.filter(
            (user) => user._id !== selectedUser._id
          ),
        ];

        return {
          messages: [...state.messages, res.data],
          users: updatedUsers,
        };
      });
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to send message"
      );
    }
  },

  subscribeToMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    socket.on("newMessage", (newMessage) => {
      const { selectedUser, users, messages } = get();
      const senderId = String(newMessage.senderId);

      const sender = users.find(
        (user) => String(user._id) === senderId
      );

      const updatedUsers = sender
        ? [
            sender,
            ...users.filter(
              (user) => String(user._id) !== senderId
            ),
          ]
        : users;

      const isCurrentChat =
        String(selectedUser?._id) === senderId;

      set({
        users: updatedUsers,
        ...(isCurrentChat
          ? { messages: [...messages, newMessage] }
          : {}),
      });
    });

    // Receive typing event
    socket.on("userTyping", ({ senderId }) => {
      const { selectedUser } = get();

      if (String(selectedUser?._id) === String(senderId)) {
        set({ isUserTyping: true });
      }
    });

    // Receive stop typing event
    socket.on("userStoppedTyping", ({ senderId }) => {
      const { selectedUser } = get();

      if (String(selectedUser?._id) === String(senderId)) {
        set({ isUserTyping: false });
      }
    });
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (!socket) return;

    socket.off("newMessage");
    socket.off("userTyping");
    socket.off("userStoppedTyping");

    set({ isUserTyping: false });
  },

  setSelectedUser: (selectedUser) =>
    set({ selectedUser, isUserTyping: false }),
}));
