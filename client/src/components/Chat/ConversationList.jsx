import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import './Chat.css';

const ConversationList = ({ onSelectConversation, selectedId, socket }) => {
    const [conversations, setConversations] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();

    useEffect(() => {
        loadConversations();
        
        if (socket) {
            socket.on('new-private-message', handleNewMessage);
            socket.on('new-group-message', handleNewMessage);
            socket.on('message-sent', handleMessageSent);
            
            return () => {
                socket.off('new-private-message');
                socket.off('new-group-message');
                socket.off('message-sent');
            };
        }
    }, [socket]);

    const loadConversations = async () => {
        try {
            const response = await axios.get('/api/messages/conversations');
            setConversations(response.data);
        } catch (error) {
            console.error('Error loading conversations:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleNewMessage = (message) => {
        // Update conversation list with new message
        loadConversations();
    };

    const handleMessageSent = (message) => {
        loadConversations();
    };

    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return `${diffDays}d ago`;
        
        return date.toLocaleDateString();
    };

    if (loading) {
        return <div className="conversation-loading">Loading conversations...</div>;
    }

    return (
        <div className="conversation-list">
            <div className="conversation-header">
                <h3>Chats</h3>
            </div>
            <div className="conversations">
                {conversations.length === 0 ? (
                    <div className="empty-conversations">
                        <p>No conversations yet</p>
                        <p className="empty-subtitle">Start chatting with friends!</p>
                    </div>
                ) : (
                    conversations.map(conv => (
                        <div
                            key={conv.conversation_id}
                            className={`conversation-item ${selectedId === conv.conversation_id ? 'active' : ''}`}
                            onClick={() => onSelectConversation(conv)}
                        >
                            <div className="conversation-avatar">
                                {conv.conversation_avatar ? (
                                    <img src={conv.conversation_avatar} alt={conv.conversation_name} />
                                ) : (
                                    <div className="avatar-placeholder">
                                        {conv.conversation_name?.[0]?.toUpperCase()}
                                    </div>
                                )}
                                {conv.unread_count > 0 && (
                                    <span className="unread-badge">{conv.unread_count}</span>
                                )}
                            </div>
                            <div className="conversation-info">
                                <div className="conversation-name">
                                    {conv.conversation_name}
                                    {conv.type === 'group' && (
                                        <span className="group-badge">Group</span>
                                    )}
                                </div>
                                <div className="last-message">
                                    {conv.last_message_sender_id === user.id ? 'You: ' : ''}
                                    {conv.last_message?.substring(0, 50)}
                                    {conv.last_message?.length > 50 && '...'}
                                </div>
                            </div>
                            <div className="conversation-time">
                                {formatTime(conv.last_message_time)}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default ConversationList;