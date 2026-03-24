import express from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { 
    getMessages, 
    getGroupMessages, 
    sendPrivateMessage, 
    sendGroupMessage,
    addReaction,
    getConversations,
    markMessagesAsRead,
    deleteMessage
} from '../controllers/messageController.js';

const router = express.Router();

// Conversation routes
router.get('/conversations', authenticateToken, getConversations);

// Private message routes
router.get('/private/:userId', authenticateToken, getMessages);
router.post('/private', authenticateToken, sendPrivateMessage);

// Group message routes
router.get('/group/:groupId', authenticateToken, getGroupMessages);
router.post('/group', authenticateToken, sendGroupMessage);

// Message interactions
router.post('/reaction', authenticateToken, addReaction);
router.post('/mark-read', authenticateToken, markMessagesAsRead);
router.delete('/:messageId', authenticateToken, deleteMessage);

export default router;