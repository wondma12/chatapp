import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import './Chat.css';

const PrivateChat = ({ friend, socket, onClose }) => {
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [typing, setTyping] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [page, setPage] = useState(0);
    const { user } = useAuth();
    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const containerRef = useRef(null);

    const loadMessages = useCallback(async (reset = false) => {
        const currentPage = reset ? 0 : page;
        const offset = currentPage * 50;
        
        try {
            const response = await axios.get(`/api/messages/private/${friend.id}?limit=50&offset=${offset}`);
            const newMessages = response.data;
            
            if (reset) {
                setMessages(newMessages);
                setPage(1);
                setHasMore(newMessages.length === 50);
            } else {
                setMessages(prev => [...newMessages, ...prev]);
                setPage(prev => prev + 1);
                setHasMore(newMessages.length === 50);
            }
        } catch (error) {
            console.error('Error loading messages:', error);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [friend.id, page]);

    useEffect(() => {
        loadMessages(true);
        
        if (socket) {
            socket.on('new-private-message', handleNewMessage);
            socket.on('user-typing', handleTyping);
            socket.on('message-reaction', handleReaction);
            socket.on('message-delivered', handleMessageDelivered);
            socket.on('messages-read-receipt', handleReadReceipt);
            
            return () => {
                socket.off('new-private-message');
                socket.off('user-typing');
                socket.off('message-reaction');
                socket.off('message-delivered');
                socket.off('messages-read-receipt');
            };
        }
    }, [socket, friend.id]);

    const handleNewMessage = (message) => {
        if (message.sender_id === friend.id || message.receiver_id === friend.id) {
            setMessages(prev => [...prev, message]);
            scrollToBottom();
            
            // Mark as read
            if (message.sender_id === friend.id) {
                socket.emit('mark-read', { messageIds: [message.id] });
            }
        }
    };

    const handleTyping = ({ userId, isTyping }) => {
        if (userId === friend.id) {
            setTyping(isTyping);
        }
    };

    const handleReaction = ({ messageId, userId, reaction }) => {
        setMessages(prev => prev.map(msg => 
            msg.id === messageId 
                ? { ...msg, my_reaction: userId === user.id ? reaction : msg.my_reaction }
                : msg
        ));
    };

    const handleMessageDelivered = ({ messageId }) => {
        setMessages(prev => prev.map(msg =>
            msg.id === messageId ? { ...msg, is_delivered: true } : msg
        ));
    };

    const handleReadReceipt = ({ messageIds, readerId }) => {
        if (readerId === friend.id) {
            setMessages(prev => prev.map(msg =>
                messageIds.includes(msg.id) ? { ...msg, is_read: true } : msg
            ));
        }
    };

    const sendMessage = (content) => {
        if (content.trim() && socket) {
            socket.emit('private-message', {
                receiverId: friend.id,
                content: content.trim()
            });
        }
    };

    const handleTypingStart = (isTyping) => {
        if (socket) {
            socket.emit('typing', {
                receiverId: friend.id,
                isTyping
            });
            
            if (isTyping && typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
                typingTimeoutRef.current = setTimeout(() => {
                    socket.emit('typing', {
                        receiverId: friend.id,
                        isTyping: false
                    });
                }, 1000);
            }
        }
    };

    const handleReactionAdd = (messageId, reaction) => {
        if (socket) {
            socket.emit('add-reaction', { messageId, reaction });
        }
    };

    const handleScroll = (e) => {
        const { scrollTop } = e.target;
        if (scrollTop === 0 && hasMore && !loadingMore) {
            setLoadingMore(true);
            loadMessages();
        }
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (messages.length > 0) {
            const unreadMessages = messages.filter(
                msg => msg.sender_id === friend.id && !msg.is_read
            );
            if (unreadMessages.length > 0) {
                socket.emit('mark-read', { 
                    messageIds: unreadMessages.map(m => m.id) 
                });
            }
        }
    }, [messages, friend.id]);

    return (
        <div className="private-chat-container">
            <div className="chat-header">
                <div className="friend-info">
                    <div className="friend-avatar">
                        {friend.profile_pic ? (
                            <img src={friend.profile_pic} alt={friend.username} />
                        ) : (
                            <div className="avatar-placeholder">
                                {friend.username?.[0]?.toUpperCase()}
                            </div>
                        )}
                        <span className={`status-dot ${friend.is_online ? 'online' : 'offline'}`} />
                    </div>
                    <div>
                        <h3>{friend.full_name || friend.username}</h3>
                        <div className="friend-status">
                            {friend.is_online ? (
                                <span className="online">● Online</span>
                            ) : (
                                <span className="offline">
                                    Last seen {new Date(friend.last_seen).toLocaleDateString()}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                <button onClick={onClose} className="close-chat">×</button>
            </div>
            
            {loading ? (
                <div className="loading-messages">Loading messages...</div>
            ) : (
                <div className="messages-wrapper" onScroll={handleScroll} ref={containerRef}>
                    {loadingMore && (
                        <div className="loading-more">Loading older messages...</div>
                    )}
                    <MessageList 
                        messages={messages} 
                        currentUser={user}
                        onReaction={handleReactionAdd}
                    />
                    {typing && (
                        <div className="typing-indicator">
                            {friend.username} is typing...
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>
            )}
            <MessageInput 
                onSendMessage={sendMessage}
                onTyping={handleTypingStart}
            />
        </div>
    );
};

export default PrivateChat;