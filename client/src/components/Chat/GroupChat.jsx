import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import GroupInfo from './GroupInfo';
import './Chat.css';

const GroupChat = ({ group, socket, onClose }) => {
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [typing, setTyping] = useState([]);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [page, setPage] = useState(0);
    const [showGroupInfo, setShowGroupInfo] = useState(false);
    const [members, setMembers] = useState([]);
    const { user } = useAuth();
    const messagesEndRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const containerRef = useRef(null);

    useEffect(() => {
        loadMessages(true);
        loadGroupMembers();
        
        if (socket) {
            socket.emit('join-group', group.id);
            
            socket.on('new-group-message', handleNewMessage);
            socket.on('user-typing', handleTyping);
            socket.on('message-reaction', handleReaction);
            socket.on('user-joined-group', handleUserJoined);
            socket.on('user-left-group', handleUserLeft);
            
            return () => {
                socket.emit('leave-group', group.id);
                socket.off('new-group-message');
                socket.off('user-typing');
                socket.off('message-reaction');
                socket.off('user-joined-group');
                socket.off('user-left-group');
            };
        }
    }, [socket, group.id]);

    const loadMessages = useCallback(async (reset = false) => {
        const currentPage = reset ? 0 : page;
        const offset = currentPage * 50;
        
        try {
            const response = await axios.get(`/api/messages/group/${group.id}?limit=50&offset=${offset}`);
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
    }, [group.id, page]);

    const loadGroupMembers = async () => {
        try {
            const response = await axios.get(`/api/groups/${group.id}/members`);
            setMembers(response.data);
        } catch (error) {
            console.error('Error loading members:', error);
        }
    };

    const handleNewMessage = (message) => {
        if (message.group_id === group.id) {
            setMessages(prev => [...prev, message]);
            scrollToBottom();
        }
    };

    const handleTyping = ({ userId, isTyping, groupId }) => {
        if (groupId === group.id && userId !== user.id) {
            setTyping(prev => {
                if (isTyping) {
                    if (!prev.includes(userId)) {
                        return [...prev, userId];
                    }
                } else {
                    return prev.filter(id => id !== userId);
                }
                return prev;
            });
        }
    };

    const handleReaction = ({ messageId, userId, reaction }) => {
        setMessages(prev => prev.map(msg => 
            msg.id === messageId 
                ? { ...msg, my_reaction: userId === user.id ? reaction : msg.my_reaction }
                : msg
        ));
    };

    const handleUserJoined = ({ userId, groupId }) => {
        if (groupId === group.id) {
            loadGroupMembers();
        }
    };

    const handleUserLeft = ({ userId, groupId }) => {
        if (groupId === group.id) {
            loadGroupMembers();
        }
    };

    const sendMessage = (content) => {
        if (content.trim() && socket) {
            socket.emit('group-message', {
                groupId: group.id,
                content: content.trim()
            });
        }
    };

    const handleTypingStart = (isTyping) => {
        if (socket) {
            socket.emit('typing', {
                groupId: group.id,
                isTyping
            });
            
            if (isTyping && typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
                typingTimeoutRef.current = setTimeout(() => {
                    socket.emit('typing', {
                        groupId: group.id,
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

    const getTypingUsernames = () => {
        return typing.map(id => {
            const member = members.find(m => m.id === id);
            return member?.username || 'Someone';
        });
    };

    const typingUsernames = getTypingUsernames();

    return (
        <div className="group-chat-container">
            <div className="chat-header">
                <div className="group-info-header">
                    <div className="group-avatar">
                        {group.group_pic ? (
                            <img src={group.group_pic} alt={group.name} />
                        ) : (
                            <div className="avatar-placeholder">
                                {group.name?.[0]?.toUpperCase()}
                            </div>
                        )}
                    </div>
                    <div>
                        <h3>{group.name}</h3>
                        <div className="group-meta">
                            {members.length} members • {group.is_private ? 'Private' : 'Public'} Group
                        </div>
                    </div>
                </div>
                <div className="chat-header-actions">
                    <button 
                        className="info-button"
                        onClick={() => setShowGroupInfo(!showGroupInfo)}
                    >
                        ℹ️
                    </button>
                    <button onClick={onClose} className="close-chat">×</button>
                </div>
            </div>
            
            <div className="chat-main">
                {showGroupInfo && (
                    <GroupInfo 
                        group={group}
                        members={members}
                        currentUser={user}
                        socket={socket}
                        onClose={() => setShowGroupInfo(false)}
                        onMemberAdded={loadGroupMembers}
                        onMemberRemoved={loadGroupMembers}
                    />
                )}
                
                <div className="messages-area">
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
                            {typingUsernames.length > 0 && (
                                <div className="typing-indicator">
                                    {typingUsernames.join(', ')} {typingUsernames.length === 1 ? 'is' : 'are'} typing...
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>
                    )}
                </div>
            </div>
            
            <MessageInput 
                onSendMessage={sendMessage}
                onTyping={handleTypingStart}
                placeholder={`Message #${group.name}`}
            />
        </div>
    );
};

export default GroupChat;