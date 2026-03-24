import Friend from '../models/Friend.js';
import User from '../models/User.js';

export const sendFriendRequest = async (req, res) => {
    try {
        const { receiverId, message } = req.body;
        const senderId = req.user.userId;

        if (senderId === receiverId) {
            return res.status(400).json({ message: 'Cannot send friend request to yourself' });
        }

        const receiver = await User.findById(receiverId);
        if (!receiver) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Check if already friends
        const areFriends = await Friend.areFriends(senderId, receiverId);
        if (areFriends) {
            return res.status(400).json({ message: 'Already friends' });
        }

        // Check if request already sent
        const existingRequest = await Friend.checkPendingRequest(senderId, receiverId);
        if (existingRequest) {
            return res.status(400).json({ message: 'Friend request already sent' });
        }

        const requestId = await Friend.sendRequest(senderId, receiverId, message);
        
        res.status(201).json({ 
            requestId, 
            message: 'Friend request sent successfully' 
        });
    } catch (error) {
        console.error('Send friend request error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const acceptFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const userId = req.user.userId;

        const accepted = await Friend.acceptRequest(requestId, req.body.senderId, userId);
        
        if (accepted) {
            res.json({ message: 'Friend request accepted' });
        } else {
            res.status(404).json({ message: 'Request not found' });
        }
    } catch (error) {
        console.error('Accept friend request error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const rejectFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        
        const rejected = await Friend.rejectRequest(requestId);
        
        if (rejected) {
            res.json({ message: 'Friend request rejected' });
        } else {
            res.status(404).json({ message: 'Request not found' });
        }
    } catch (error) {
        console.error('Reject friend request error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getFriends = async (req, res) => {
    try {
        const friends = await Friend.getFriends(req.user.userId);
        res.json(friends);
    } catch (error) {
        console.error('Get friends error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getPendingRequests = async (req, res) => {
    try {
        const requests = await Friend.getPendingRequests(req.user.userId);
        res.json(requests);
    } catch (error) {
        console.error('Get pending requests error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const getFriendSuggestions = async (req, res) => {
    try {
        const suggestions = await Friend.getSuggestions(req.user.userId);
        res.json(suggestions);
    } catch (error) {
        console.error('Get suggestions error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const removeFriend = async (req, res) => {
    try {
        const { friendId } = req.params;
        const userId = req.user.userId;
        
        const removed = await Friend.removeFriend(userId, friendId);
        
        if (removed) {
            res.json({ message: 'Friend removed successfully' });
        } else {
            res.status(404).json({ message: 'Friend not found' });
        }
    } catch (error) {
        console.error('Remove friend error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

export const searchUsers = async (req, res) => {
    try {
        const { query } = req.query;
        const userId = req.user.userId;
        
        const users = await User.searchUsers(query, userId);
        res.json(users);
    } catch (error) {
        console.error('Search users error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};