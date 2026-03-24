import express from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import {
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    getFriends,
    getPendingRequests,
    getFriendSuggestions,
    removeFriend,
    searchUsers
} from '../controllers/friendController.js';

const router = express.Router();

router.get('/', authenticateToken, getFriends);
router.get('/pending', authenticateToken, getPendingRequests);
router.get('/suggestions', authenticateToken, getFriendSuggestions);
router.get('/search', authenticateToken, searchUsers);
router.post('/request', authenticateToken, sendFriendRequest);
router.post('/accept/:requestId', authenticateToken, acceptFriendRequest);
router.post('/reject/:requestId', authenticateToken, rejectFriendRequest);
router.delete('/:friendId', authenticateToken, removeFriend);

export default router;