import Group from '../models/Group.js';

export const createGroup = async (req, res) => {
    try {
        const { name, description, isPrivate } = req.body;
        const userId = req.user.userId;

        if (!name || name.trim() === '') {
            return res.status(400).json({ message: 'Group name is required' });
        }

        const groupId = await Group.create({
            name: name.trim(),
            description: description || '',
            createdBy: userId,
            isPrivate: isPrivate || false
        });

        const group = await Group.getGroupById(groupId);
        res.status(201).json({ group, message: 'Group created successfully' });
    } catch (error) {
        console.error('Create group error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const addMemberToGroup = async (req, res) => {
    try {
        const { groupId, userId, role } = req.body;
        const currentUserId = req.user.userId;

        const members = await Group.getGroupMembers(groupId);
        const currentUserMember = members.find(m => m.id === currentUserId);
        
        if (!currentUserMember || currentUserMember.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can add members' });
        }

        await Group.addMember(groupId, userId, role || 'member');
        
        res.json({ message: 'Member added successfully' });
    } catch (error) {
        console.error('Add member error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const removeMemberFromGroup = async (req, res) => {
    try {
        const { groupId, userId } = req.params;
        const currentUserId = req.user.userId;

        const members = await Group.getGroupMembers(groupId);
        const currentUserMember = members.find(m => m.id === currentUserId);
        
        if (currentUserId !== parseInt(userId) && (!currentUserMember || currentUserMember.role !== 'admin')) {
            return res.status(403).json({ message: 'Only admins can remove members' });
        }

        const removed = await Group.removeMember(groupId, parseInt(userId));
        
        if (removed) {
            res.json({ message: 'Member removed successfully' });
        } else {
            res.status(404).json({ message: 'Member not found' });
        }
    } catch (error) {
        console.error('Remove member error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getUserGroups = async (req, res) => {
    try {
        const groups = await Group.getGroups(req.user.userId);
        res.json(groups);
    } catch (error) {
        console.error('Get user groups error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getGroupMembers = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.user.userId;

        const isMember = await Group.isMember(groupId, userId);
        if (!isMember) {
            return res.status(403).json({ message: 'You are not a member of this group' });
        }

        const members = await Group.getGroupMembers(groupId);
        res.json(members);
    } catch (error) {
        console.error('Get group members error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const updateMemberRole = async (req, res) => {
    try {
        const { groupId, userId } = req.params;
        const { role } = req.body;
        const currentUserId = req.user.userId;

        const members = await Group.getGroupMembers(groupId);
        const currentUserMember = members.find(m => m.id === currentUserId);
        
        if (!currentUserMember || currentUserMember.role !== 'admin') {
            return res.status(403).json({ message: 'Only admins can change roles' });
        }

        const updated = await Group.updateRole(groupId, userId, role);
        
        if (updated) {
            res.json({ message: 'Role updated successfully' });
        } else {
            res.status(404).json({ message: 'Member not found' });
        }
    } catch (error) {
        console.error('Update role error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const updateGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { name, description } = req.body;
        const userId = req.user.userId;

        const group = await Group.getGroupById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (group.created_by !== userId) {
            return res.status(403).json({ message: 'Only the creator can update group info' });
        }

        const updated = await Group.updateGroup(groupId, { name, description });
        
        if (updated) {
            const updatedGroup = await Group.getGroupById(groupId);
            res.json({ group: updatedGroup, message: 'Group updated successfully' });
        } else {
            res.status(400).json({ message: 'No changes made' });
        }
    } catch (error) {
        console.error('Update group error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const deleteGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.user.userId;

        const group = await Group.getGroupById(groupId);
        if (!group) {
            return res.status(404).json({ message: 'Group not found' });
        }

        if (group.created_by !== userId) {
            return res.status(403).json({ message: 'Only the creator can delete the group' });
        }

        const deleted = await Group.deleteGroup(groupId);
        
        if (deleted) {
            res.json({ message: 'Group deleted successfully' });
        } else {
            res.status(404).json({ message: 'Group not found' });
        }
    } catch (error) {
        console.error('Delete group error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getGroupById = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.user.userId;

        const isMember = await Group.isMember(groupId, userId);
        if (!isMember) {
            return res.status(403).json({ message: 'You are not a member of this group' });
        }

        const group = await Group.getGroupById(groupId);
        res.json(group);
    } catch (error) {
        console.error('Get group by ID error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};