
import { Server } from "socket.io";
import http from "http";
import express from "express";

const app = express();
const server = http.createServer(app);

const io = new Server(server);

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

const userSocketMap = {};

io.on("connection", (socket) => {
  console.log("A user connected", socket.id);

  const userId = socket.handshake.query.userId;

  let typingToUserId = null;

  if (userId) userSocketMap[userId] = socket.id;

  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  // User starts typing
  socket.on("typing", ({ receiverId }) => {
    const receiverSocketId = userSocketMap[receiverId];

    if (receiverSocketId) {
      typingToUserId = receiverId;

      io.to(receiverSocketId).emit("userTyping", {
        senderId: userId,
      });
    }
  });

  // User stops typing
  socket.on("stopTyping", ({ receiverId }) => {
    const receiverSocketId = userSocketMap[receiverId];

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("userStoppedTyping", {
        senderId: userId,
      });
    }

    typingToUserId = null;
  });

  socket.on("disconnect", () => {
    console.log("A user disconnected", socket.id);

    // Hide typing indicator if user disconnects
    if (typingToUserId) {
      const receiverSocketId = userSocketMap[typingToUserId];

      if (receiverSocketId) {
        io.to(receiverSocketId).emit("userStoppedTyping", {
          senderId: userId,
        });
      }
    }

    delete userSocketMap[userId];

    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

export { io, app, server };
