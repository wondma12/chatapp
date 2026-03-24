import Message from '../models/Message.js';
import User from '../models/User.js';
import Friend from '../models/Friend.js';
import Group from '../models/Group.js';

export const setupSocket = (io) => {
    const userSockets = new Map();
    const typingUsers = new Map();

    io.on('connection', (socket) => {
        console.log('New client connected:', socket.id);

        socket.on('user-connected', async (userId) => {
            socket.userId = userId;
            userSockets.set(userId, socket.id);
            
            await User.updateOnlineStatus(userId, true);
            
            const friends = await Friend.getFriends(userId);
            friends.forEach(friend => {
                const friendSocketId = userSockets.get(friend.id);
                if (friendSocketId) {
                    io.to(friendSocketId).emit('friend-online', { userId });
                }
            });
            
            const onlineFriends = friends.filter(f => userSockets.has(f.id));
            socket.emit('online-friends', onlineFriends.map(f => f.id));
        });

        socket.on('private-message', async (data) => {
            try {
                const { receiverId, content, messageType = 'text', replyTo = null } = data;
                const senderId = socket.userId;
                
                const areFriends = await Friend.areFriends(senderId, receiverId);
                if (!areFriends) {
                    socket.emit('message-error', { error: 'You can only message friends' });
                    return;
                }
                
                const messageId = await Message.create({
                    senderId,
                    receiverId,
                    content: content.trim(),
                    messageType,
                    replyTo
                });
                
                const newMessage = await Message.getById(messageId);
                
                const receiverSocketId = userSockets.get(receiverId);
                if (receiverSocketId) {
                    io.to(receiverSocketId).emit('new-private-message', newMessage);
                    await Message.markAsDelivered(messageId);
                    io.to(receiverSocketId).emit('message-delivered', { messageId });
                }
                
                socket.emit('message-sent', newMessage);
                
            } catch (error) {
                console.error('Private message error:', error);
                socket.emit('message-error', { error: 'Failed to send message' });
            }
        });

        socket.on('group-message', async (data) => {
            try {
                const { groupId, content, messageType = 'text' } = data;
                const senderId = socket.userId;
                
                const isMember = await Group.isMember(groupId, senderId);
                if (!isMember) {
                    socket.emit('message-error', { error: 'You are not a member of this group' });
                    return;
                }
                
                const messageId = await Message.create({
                    senderId,
                    groupId,
                    content: content.trim(),
                    messageType
                });
                
                const newMessage = await Message.getById(messageId);
                
                io.to(`group-${groupId}`).emit('new-group-message', newMessage);
                socket.emit('message-sent', newMessage);
                
            } catch (error) {
                console.error('Group message error:', error);
                socket.emit('message-error', { error: 'Failed to send message' });
            }
        });

        socket.on('typing', async (data) => {
            const { receiverId, groupId, isTyping } = data;
            const senderId = socket.userId;
            
            const conversationKey = groupId ? `group-${groupId}` : `private-${Math.min(senderId, receiverId)}-${Math.max(senderId, receiverId)}`;
            
            if (isTyping) {
                if (typingUsers.has(conversationKey)) {
                    clearTimeout(typingUsers.get(conversationKey).timeout);
                }
                
                const timeout = setTimeout(async () => {
                    if (groupId) {
                        socket.to(`group-${groupId}`).emit('user-typing', {
                            userId: senderId,
                            isTyping: false,
                            groupId
                        });
                    } else if (receiverId) {
                        const receiverSocketId = userSockets.get(receiverId);
                        if (receiverSocketId) {
                            io.to(receiverSocketId).emit('user-typing', {
                                userId: senderId,
                                isTyping: false
                            });
                        }
                    }
                    typingUsers.delete(conversationKey);
                }, 3000);
                
                typingUsers.set(conversationKey, { userId: senderId, timeout });
                
                if (groupId) {
                    socket.to(`group-${groupId}`).emit('user-typing', {
                        userId: senderId,
                        isTyping: true,
                        groupId
                    });
                } else if (receiverId) {
                    const receiverSocketId = userSockets.get(receiverId);
                    if (receiverSocketId) {
                        io.to(receiverSocketId).emit('user-typing', {
                            userId: senderId,
                            isTyping: true
                        });
                    }
                }
            } else {
                if (typingUsers.has(conversationKey)) {
                    clearTimeout(typingUsers.get(conversationKey).timeout);
                    typingUsers.delete(conversationKey);
                }
                
                if (groupId) {
                    socket.to(`group-${groupId}`).emit('user-typing', {
                        userId: senderId,
                        isTyping: false,
                        groupId
                    });
                } else if (receiverId) {
                    const receiverSocketId = userSockets.get(receiverId);
                    if (receiverSocketId) {
                        io.to(receiverSocketId).emit('user-typing', {
                            userId: senderId,
                            isTyping: false
                        });
                    }
                }
            }
        });

        socket.on('add-reaction', async (data) => {
            try {
                const { messageId, reaction } = data;
                const userId = socket.userId;
                
                await Message.addReaction(messageId, userId, reaction);
                
                const message = await Message.getById(messageId);
                if (message) {
                    const recipientId = message.receiver_id || message.group_id;
                    if (recipientId) {
                        const recipientSocketId = userSockets.get(recipientId);
                        if (recipientSocketId) {
                            io.to(recipientSocketId).emit('message-reaction', {
                                messageId,
                                userId,
                                reaction,
                                message
                            });
                        }
                    }
                    
                    if (message.group_id) {
                        socket.to(`group-${message.group_id}`).emit('message-reaction', {
                            messageId,
                            userId,
                            reaction,
                            message
                        });
                    }
                }
            } catch (error) {
                console.error('Add reaction error:', error);
            }
        });

        socket.on('mark-read', async (data) => {
            try {
                const { messageIds, conversationId } = data;
                const userId = socket.userId;
                
                for (const messageId of messageIds) {
                    await Message.markAsRead(messageId, userId);
                }
                
                socket.emit('messages-read', { conversationId, messageIds });
                
                const firstMessage = await Message.getById(messageIds[0]);
                if (firstMessage && firstMessage.sender_id !== userId) {
                    const senderSocketId = userSockets.get(firstMessage.sender_id);
                    if (senderSocketId) {
                        io.to(senderSocketId).emit('messages-read-receipt', {
                            messageIds,
                            readerId: userId,
                            conversationId
                        });
                    }
                }
            } catch (error) {
                console.error('Mark read error:', error);
            }
        });

        socket.on('join-group', async (groupId) => {
            const userId = socket.userId;
            const isMember = await Group.isMember(groupId, userId);
            
            if (isMember) {
                socket.join(`group-${groupId}`);
                console.log(`User ${userId} joined group ${groupId}`);
                
                socket.to(`group-${groupId}`).emit('user-joined-group', {
                    userId,
                    groupId,
                    timestamp: new Date()
                });
            } else {
                socket.emit('error', { message: 'Not a member of this group' });
            }
        });

        socket.on('leave-group', async (groupId) => {
            const userId = socket.userId;
            socket.leave(`group-${groupId}`);
            console.log(`User ${userId} left group ${groupId}`);
            
            socket.to(`group-${groupId}`).emit('user-left-group', {
                userId,
                groupId,
                timestamp: new Date()
            });
        });

        socket.on('disconnect', async () => {
            console.log('Client disconnected:', socket.id);
            
            if (socket.userId) {
                userSockets.delete(socket.userId);
                await User.updateOnlineStatus(socket.userId, false);
                
                const friends = await Friend.getFriends(socket.userId);
                friends.forEach(friend => {
                    const friendSocketId = userSockets.get(friend.id);
                    if (friendSocketId) {
                        io.to(friendSocketId).emit('friend-offline', { 
                            userId: socket.userId 
                        });
                    }
                });
                
                for (const [key, value] of typingUsers.entries()) {
                    if (value.userId === socket.userId) {
                        clearTimeout(value.timeout);
                        typingUsers.delete(key);
                    }
                }
            }
        });
    });
};