import Message from '../models/Message.js';
import User from '../models/User.js';
import Friend from '../models/Friend.js';
import Group from '../models/Group.js';

export const getMessages = async (req, res) => {
    try {
        const { userId } = req.params;
        const currentUserId = req.user.userId;
        const limit = parseInt(req.query.limit) || 50;
        const offset = parseInt(req.query.offset) || 0;

        const areFriends = await Friend.areFriends(currentUserId, userId);
        if (!areFriends) {
            return res.status(403).json({ message: 'You can only view messages from friends' });
        }

        const messages = await Message.getPrivateMessages(currentUserId, userId, limit, offset);
        res.json(messages);
    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getGroupMessages = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.user.userId;
        const limit = parseInt(req.query.limit) || 50;
        const offset = parseInt(req.query.offset) || 0;

        const isMember = await Group.isMember(groupId, userId);
        if (!isMember) {
            return res.status(403).json({ message: 'You are not a member of this group' });
        }

        const messages = await Message.getGroupMessages(groupId, limit, offset);
        res.json(messages);
    } catch (error) {
        console.error('Get group messages error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const sendPrivateMessage = async (req, res) => {
    try {
        const { receiverId, content, messageType, replyTo } = req.body;
        const senderId = req.user.userId;

        if (senderId === receiverId) {
            return res.status(400).json({ message: 'Cannot send message to yourself' });
        }

        if (!content || content.trim() === '') {
            return res.status(400).json({ message: 'Message cannot be empty' });
        }

        const areFriends = await Friend.areFriends(senderId, receiverId);
        if (!areFriends) {
            return res.status(403).json({ message: 'You can only message friends' });
        }

        const messageId = await Message.create({
            senderId,
            receiverId,
            content: content.trim(),
            messageType: messageType || 'text',
            replyTo
        });

        const newMessage = await Message.getById(messageId);
        
        res.status(201).json(newMessage);
    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const sendGroupMessage = async (req, res) => {
    try {
        const { groupId, content, messageType } = req.body;
        const senderId = req.user.userId;

        if (!content || content.trim() === '') {
            return res.status(400).json({ message: 'Message cannot be empty' });
        }

        const isMember = await Group.isMember(groupId, senderId);
        if (!isMember) {
            return res.status(403).json({ message: 'You are not a member of this group' });
        }

        const messageId = await Message.create({
            senderId,
            groupId,
            content: content.trim(),
            messageType: messageType || 'text'
        });

        const newMessage = await Message.getById(messageId);
        
        res.status(201).json(newMessage);
    } catch (error) {
        console.error('Send group message error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const addReaction = async (req, res) => {
    try {
        const { messageId, reaction } = req.body;
        const userId = req.user.userId;

        await Message.addReaction(messageId, userId, reaction);
        
        res.json({ message: 'Reaction added successfully' });
    } catch (error) {
        console.error('Add reaction error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getConversations = async (req, res) => {
    try {
        const userId = req.user.userId;
        const conversations = await Message.getConversations(userId);
        res.json(conversations);
    } catch (error) {
        console.error('Get conversations error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const markMessagesAsRead = async (req, res) => {
    try {
        const { messageIds } = req.body;
        const userId = req.user.userId;

        for (const messageId of messageIds) {
            await Message.markAsRead(messageId, userId);
        }

        res.json({ message: 'Messages marked as read' });
    } catch (error) {
        console.error('Mark as read error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const deleteMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const userId = req.user.userId;

        const deleted = await Message.deleteMessage(messageId, userId);
        
        if (deleted) {
            res.json({ message: 'Message deleted successfully' });
        } else {
            res.status(404).json({ message: 'Message not found or unauthorized' });
        }
    } catch (error) {
        console.error('Delete message error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};