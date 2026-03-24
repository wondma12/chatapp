import express from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import {
    createGroup,
    addMemberToGroup,
    removeMemberFromGroup,
    getUserGroups,
    getGroupMembers,
    updateMemberRole,
    updateGroup,
    deleteGroup,
    getGroupById
} from '../controllers/groupController.js';

const router = express.Router();

// Group routes
router.get('/', authenticateToken, getUserGroups);
router.post('/', authenticateToken, createGroup);
router.get('/:groupId', authenticateToken, getGroupById);
router.put('/:groupId', authenticateToken, updateGroup);
router.delete('/:groupId', authenticateToken, deleteGroup);

// Member routes
router.get('/:groupId/members', authenticateToken, getGroupMembers);
router.post('/:groupId/members', authenticateToken, addMemberToGroup);
router.put('/:groupId/members/:userId/role', authenticateToken, updateMemberRole);
router.delete('/:groupId/members/:userId', authenticateToken, removeMemberFromGroup);

export default router;