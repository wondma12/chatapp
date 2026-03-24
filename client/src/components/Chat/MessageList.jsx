import React, { useState, useRef, useEffect } from 'react';
import './Chat.css';

const MessageList = ({ messages, currentUser, onReaction }) => {
    const [showReactionPicker, setShowReactionPicker] = useState(null);
    const [replyTo, setReplyTo] = useState(null);
    const reactionPickerRef = useRef(null);

    const reactions = ['👍', '❤️', '😂', '😮', '😢', '👏', '🔥', '🎉'];

    const formatTime = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays === 1) return 'Yesterday';
        
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const handleReactionClick = (messageId, reaction) => {
        onReaction(messageId, reaction);
        setShowReactionPicker(null);
    };

    const handleReply = (message) => {
        setReplyTo(message);
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (reactionPickerRef.current && !reactionPickerRef.current.contains(event.target)) {
                setShowReactionPicker(null);
            }
        };
        
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    if (messages.length === 0) {
        return (
            <div className="empty-messages">
                <div className="empty-message-icon">💬</div>
                <p>No messages yet</p>
                <p className="empty-message-subtitle">Be the first to send a message!</p>
            </div>
        );
    }

    return (
        <div className="messages-container">
            {replyTo && (
                <div className="reply-preview">
                    <div className="reply-content">
                        <strong>Replying to {replyTo.username}</strong>
                        <p>{replyTo.content}</p>
                    </div>
                    <button onClick={() => setReplyTo(null)}>×</button>
                </div>
            )}
            
            {messages.map((message, index) => {
                const isOwnMessage = message.sender_id === currentUser?.id;
                const showAvatar = !isOwnMessage && 
                    (index === 0 || messages[index - 1]?.sender_id !== message.sender_id);
                
                const messageReactions = message.reactions || [];
                const groupedReactions = messageReactions.reduce((acc, r) => {
                    acc[r.reaction] = (acc[r.reaction] || 0) + 1;
                    return acc;
                }, {});
                
                return (
                    <div
                        key={message.id || index}
                        className={`message ${isOwnMessage ? 'own-message' : 'other-message'}`}
                    >
                        {!isOwnMessage && showAvatar && (
                            <div className="message-avatar">
                                {message.profile_pic ? (
                                    <img src={message.profile_pic} alt={message.username} />
                                ) : (
                                    <div className="avatar-placeholder">
                                        {message.username?.[0]?.toUpperCase() || 'U'}
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="message-bubble">
                            <div className="message-header">
                                <strong>{message.username}</strong>
                                <small>{formatTime(message.created_at)}</small>
                            </div>
                            
                            {message.reply_to && (
                                <div className="replied-message">
                                    <div className="replied-content">
                                        <strong>Replying to {message.reply_to_username}</strong>
                                        <p>{message.reply_to_content}</p>
                                    </div>
                                </div>
                            )}
                            
                            <div className="message-content">{message.content}</div>
                            
                            {message.file_url && (
                                <div className="message-attachment">
                                    {message.message_type === 'image' ? (
                                        <img src={message.file_url} alt="attachment" />
                                    ) : (
                                        <a href={message.file_url} target="_blank" rel="noopener noreferrer">
                                            📎 Download file
                                        </a>
                                    )}
                                </div>
                            )}
                            
                            <div className="message-footer">
                                {Object.keys(groupedReactions).length > 0 && (
                                    <div className="message-reactions">
                                        {Object.entries(groupedReactions).map(([reaction, count]) => (
                                            <span key={reaction} className="reaction-badge">
                                                {reaction} {count}
                                            </span>
                                        ))}
                                    </div>
                                )}
                                
                                <div className="message-actions">
                                    <button 
                                        className="action-btn"
                                        onClick={() => handleReply(message)}
                                    >
                                        ↩️
                                    </button>
                                    <div className="reaction-picker-container" ref={reactionPickerRef}>
                                        <button 
                                            className="action-btn"
                                            onClick={() => setShowReactionPicker(showReactionPicker === message.id ? null : message.id)}
                                        >
                                            😊
                                        </button>
                                        {showReactionPicker === message.id && (
                                            <div className="reaction-picker">
                                                {reactions.map(reaction => (
                                                    <button
                                                        key={reaction}
                                                        className="reaction-option"
                                                        onClick={() => handleReactionClick(message.id, reaction)}
                                                    >
                                                        {reaction}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {message.is_read && isOwnMessage && (
                                    <span className="read-status">✓✓</span>
                                )}
                                {message.is_delivered && isOwnMessage && !message.is_read && (
                                    <span className="delivered-status">✓✓</span>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default MessageList;