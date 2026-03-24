import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import './Friends.css';

const FriendList = ({ onSelectFriend, selectedFriendId, socket }) => {
    const [friends, setFriends] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [activeTab, setActiveTab] = useState('friends');
    const [loading, setLoading] = useState(false);
    const { user } = useAuth();

    useEffect(() => {
        loadFriends();
        loadPendingRequests();
        loadSuggestions();

        if (socket) {
            socket.on('friend-online', handleFriendOnline);
            socket.on('friend-offline', handleFriendOffline);
            socket.on('friend-request-received', handleNewFriendRequest);
            socket.on('friend-request-accepted', handleRequestAccepted);

            return () => {
                socket.off('friend-online');
                socket.off('friend-offline');
                socket.off('friend-request-received');
                socket.off('friend-request-accepted');
            };
        }
    }, [socket]);

    const loadFriends = async () => {
        try {
            const response = await axios.get('/api/friends');
            setFriends(response.data);
        } catch (error) {
            console.error('Error loading friends:', error);
        }
    };

    const loadPendingRequests = async () => {
        try {
            const response = await axios.get('/api/friends/pending');
            setPendingRequests(response.data);
        } catch (error) {
            console.error('Error loading pending requests:', error);
        }
    };

    const loadSuggestions = async () => {
        try {
            const response = await axios.get('/api/friends/suggestions');
            setSuggestions(response.data);
        } catch (error) {
            console.error('Error loading suggestions:', error);
        }
    };

    const searchUsers = async () => {
        if (!searchTerm.trim()) {
            setSearchResults([]);
            return;
        }

        setLoading(true);
        try {
            const response = await axios.get(`/api/friends/search?query=${searchTerm}`);
            setSearchResults(response.data);
        } catch (error) {
            console.error('Error searching users:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleFriendOnline = ({ userId }) => {
        setFriends(prev => prev.map(friend => 
            friend.id === userId ? { ...friend, is_online: true } : friend
        ));
    };

    const handleFriendOffline = ({ userId }) => {
        setFriends(prev => prev.map(friend => 
            friend.id === userId ? { ...friend, is_online: false } : friend
        ));
    };

    const handleNewFriendRequest = (request) => {
        setPendingRequests(prev => [request, ...prev]);
    };

    const handleRequestAccepted = ({ friendId }) => {
        // Reload friends list
        loadFriends();
        loadPendingRequests();
    };

    const sendFriendRequest = async (receiverId) => {
        try {
            await axios.post('/api/friends/request', { receiverId });
            alert('Friend request sent!');
            loadSuggestions();
        } catch (error) {
            alert(error.response?.data?.message || 'Error sending request');
        }
    };

    const acceptRequest = async (requestId, senderId) => {
        try {
            await axios.post(`/api/friends/accept/${requestId}`, { senderId });
            loadFriends();
            loadPendingRequests();
            
            if (socket) {
                socket.emit('friend-request-accepted', { friendId: senderId });
            }
        } catch (error) {
            alert('Error accepting request');
        }
    };

    const rejectRequest = async (requestId) => {
        try {
            await axios.post(`/api/friends/reject/${requestId}`);
            loadPendingRequests();
        } catch (error) {
            alert('Error rejecting request');
        }
    };

    const removeFriend = async (friendId) => {
        if (confirm('Are you sure you want to remove this friend?')) {
            try {
                await axios.delete(`/api/friends/${friendId}`);
                loadFriends();
            } catch (error) {
                alert('Error removing friend');
            }
        }
    };

    useEffect(() => {
        const delayDebounce = setTimeout(() => {
            if (searchTerm) {
                searchUsers();
            } else {
                setSearchResults([]);
            }
        }, 500);

        return () => clearTimeout(delayDebounce);
    }, [searchTerm]);

    return (
        <div className="friend-list-container">
            <div className="friend-list-header">
                <h3>Friends</h3>
                <div className="search-box">
                    <input
                        type="text"
                        placeholder="Search users..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <i className="search-icon">🔍</i>
                </div>
            </div>

            <div className="friend-tabs">
                <button 
                    className={activeTab === 'friends' ? 'active' : ''}
                    onClick={() => setActiveTab('friends')}
                >
                    Friends ({friends.length})
                </button>
                <button 
                    className={activeTab === 'requests' ? 'active' : ''}
                    onClick={() => setActiveTab('requests')}
                >
                    Requests ({pendingRequests.length})
                </button>
                <button 
                    className={activeTab === 'suggestions' ? 'active' : ''}
                    onClick={() => setActiveTab('suggestions')}
                >
                    Suggestions
                </button>
            </div>

            <div className="friend-list-content">
                {activeTab === 'friends' && (
                    <div className="friends-list">
                        {friends.length === 0 ? (
                            <div className="empty-state">
                                <p>No friends yet. Add some friends to start chatting!</p>
                            </div>
                        ) : (
                            friends.map(friend => (
                                <div 
                                    key={friend.id}
                                    className={`friend-item ${selectedFriendId === friend.id ? 'selected' : ''}`}
                                    onClick={() => onSelectFriend(friend)}
                                >
                                    <div className="friend-avatar">
                                        {friend.profile_pic ? (
                                            <img src={friend.profile_pic} alt={friend.username} />
                                        ) : (
                                            <div className="avatar-placeholder">
                                                {friend.username[0].toUpperCase()}
                                            </div>
                                        )}
                                        <span className={`status-dot ${friend.is_online ? 'online' : 'offline'}`} />
                                    </div>
                                    <div className="friend-info">
                                        <div className="friend-name">
                                            {friend.full_name || friend.username}
                                        </div>
                                        <div className="friend-username">
                                            @{friend.username}
                                        </div>
                                        {friend.bio && (
                                            <div className="friend-bio">{friend.bio}</div>
                                        )}
                                    </div>
                                    <button 
                                        className="remove-friend"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            removeFriend(friend.id);
                                        }}
                                    >
                                        ×
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'requests' && (
                    <div className="requests-list">
                        {pendingRequests.length === 0 ? (
                            <div className="empty-state">
                                <p>No pending friend requests</p>
                            </div>
                        ) : (
                            pendingRequests.map(request => (
                                <div key={request.id} className="request-item">
                                    <div className="request-avatar">
                                        {request.profile_pic ? (
                                            <img src={request.profile_pic} alt={request.username} />
                                        ) : (
                                            <div className="avatar-placeholder">
                                                {request.username[0].toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <div className="request-info">
                                        <div className="request-name">
                                            {request.full_name || request.username}
                                        </div>
                                        <div className="request-username">
                                            @{request.username}
                                        </div>
                                        {request.message && (
                                            <div className="request-message">
                                                "{request.message}"
                                            </div>
                                        )}
                                    </div>
                                    <div className="request-actions">
                                        <button 
                                            className="accept-btn"
                                            onClick={() => acceptRequest(request.id, request.sender_id)}
                                        >
                                            Accept
                                        </button>
                                        <button 
                                            className="reject-btn"
                                            onClick={() => rejectRequest(request.id)}
                                        >
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'suggestions' && (
                    <div className="suggestions-list">
                        {searchTerm ? (
                            loading ? (
                                <div className="loading">Searching...</div>
                            ) : (
                                searchResults.map(user => (
                                    <div key={user.id} className="suggestion-item">
                                        <div className="suggestion-avatar">
                                            {user.profile_pic ? (
                                                <img src={user.profile_pic} alt={user.username} />
                                            ) : (
                                                <div className="avatar-placeholder">
                                                    {user.username[0].toUpperCase()}
                                                </div>
                                            )}
                                        </div>
                                        <div className="suggestion-info">
                                            <div className="suggestion-name">
                                                {user.full_name || user.username}
                                            </div>
                                            <div className="suggestion-username">
                                                @{user.username}
                                            </div>
                                            {user.bio && (
                                                <div className="suggestion-bio">{user.bio}</div>
                                            )}
                                        </div>
                                        <button 
                                            className="add-friend-btn"
                                            onClick={() => sendFriendRequest(user.id)}
                                        >
                                            Add Friend
                                        </button>
                                    </div>
                                ))
                            )
                        ) : (
                            suggestions.map(user => (
                                <div key={user.id} className="suggestion-item">
                                    <div className="suggestion-avatar">
                                        {user.profile_pic ? (
                                            <img src={user.profile_pic} alt={user.username} />
                                        ) : (
                                            <div className="avatar-placeholder">
                                                {user.username[0].toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <div className="suggestion-info">
                                        <div className="suggestion-name">
                                            {user.full_name || user.username}
                                        </div>
                                        <div className="suggestion-username">
                                            @{user.username}
                                        </div>
                                        {user.bio && (
                                            <div className="suggestion-bio">{user.bio}</div>
                                        )}
                                    </div>
                                    <button 
                                        className="add-friend-btn"
                                        onClick={() => sendFriendRequest(user.id)}
                                    >
                                        Add Friend
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default FriendList;