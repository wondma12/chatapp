import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import ConversationList from './ConversationList';
import FriendList from '../Friends/FriendList';
import GroupList from './GroupList';
import PrivateChat from './PrivateChat';
import GroupChat from './GroupChat';
import './Chat.css';

const ChatRoom = () => {
    const { user, socket } = useAuth();
    const [activeTab, setActiveTab] = useState('chats'); // chats, friends, groups
    const [selectedConversation, setSelectedConversation] = useState(null);
    const [selectedFriend, setSelectedFriend] = useState(null);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [conversations, setConversations] = useState([]);

    useEffect(() => {
        // Load conversations
        const loadConversations = async () => {
            try {
                const response = await axios.get('/api/messages/conversations');
                setConversations(response.data);
            } catch (error) {
                console.error('Error loading conversations:', error);
            }
        };
        
        loadConversations();
    }, []);

    const handleSelectConversation = (conv) => {
        setSelectedConversation(conv);
        setSelectedFriend(null);
        setSelectedGroup(null);
    };

    const handleSelectFriend = (friend) => {
        setSelectedFriend(friend);
        setSelectedConversation(null);
        setSelectedGroup(null);
    };

    const handleSelectGroup = (group) => {
        setSelectedGroup(group);
        setSelectedConversation(null);
        setSelectedFriend(null);
    };

    const handleCloseChat = () => {
        setSelectedConversation(null);
        setSelectedFriend(null);
        setSelectedGroup(null);
    };

    return (
        <div className="chat-app">
            {/* Sidebar with Tabs */}
            <div className="sidebar">
                <div className="sidebar-tabs">
                    <button 
                        className={activeTab === 'chats' ? 'active' : ''}
                        onClick={() => setActiveTab('chats')}
                    >
                        💬 Chats
                    </button>
                    <button 
                        className={activeTab === 'friends' ? 'active' : ''}
                        onClick={() => setActiveTab('friends')}
                    >
                        👥 Friends
                    </button>
                    <button 
                        className={activeTab === 'groups' ? 'active' : ''}
                        onClick={() => setActiveTab('groups')}
                    >
                        👥 Groups
                    </button>
                </div>
                
                {activeTab === 'chats' && (
                    <ConversationList 
                        onSelectConversation={handleSelectConversation}
                        selectedId={selectedConversation?.conversation_id}
                        socket={socket}
                    />
                )}
                
                {activeTab === 'friends' && (
                    <FriendList 
                        onSelectFriend={handleSelectFriend}
                        selectedFriendId={selectedFriend?.id}
                        socket={socket}
                    />
                )}
                
                {activeTab === 'groups' && (
                    <GroupList 
                        onSelectGroup={handleSelectGroup}
                        selectedGroupId={selectedGroup?.id}
                        socket={socket}
                    />
                )}
            </div>
            
            {/* Chat Area */}
            <div className="chat-area">
                {selectedConversation && (
                    <>
                        {selectedConversation.type === 'private' ? (
                            <PrivateChat 
                                friend={selectedConversation.friend}
                                socket={socket}
                                onClose={handleCloseChat}
                            />
                        ) : (
                            <GroupChat 
                                group={selectedConversation.group}
                                socket={socket}
                                onClose={handleCloseChat}
                            />
                        )}
                    </>
                )}
                
                {selectedFriend && (
                    <PrivateChat 
                        friend={selectedFriend}
                        socket={socket}
                        onClose={handleCloseChat}
                    />
                )}
                
                {selectedGroup && (
                    <GroupChat 
                        group={selectedGroup}
                        socket={socket}
                        onClose={handleCloseChat}
                    />
                )}
                
                {!selectedConversation && !selectedFriend && !selectedGroup && (
                    <div className="welcome-screen">
                        <div className="welcome-content">
                            <div className="welcome-icon">💬</div>
                            <h2>Welcome to ChatApp</h2>
                            <p>Select a conversation to start chatting</p>
                            <div className="welcome-features">
                                <div className="feature">
                                    <span>👥</span>
                                    <span>Chat with friends</span>
                                </div>
                                <div className="feature">
                                    <span>👥</span>
                                    <span>Create groups</span>
                                </div>
                                <div className="feature">
                                    <span>😊</span>
                                    <span>React to messages</span>
                                </div>
                                <div className="feature">
                                    <span>📱</span>
                                    <span>Real-time updates</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ChatRoom;