import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import './Chat.css';

const GroupList = ({ onSelectGroup, selectedGroupId, onCreateGroup }) => {
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newGroup, setNewGroup] = useState({
        name: '',
        description: '',
        isPrivate: false
    });
    const { user, socket } = useAuth();

    useEffect(() => {
        loadGroups();
        
        if (socket) {
            socket.on('new-group-created', handleNewGroup);
            socket.on('group-updated', handleGroupUpdate);
            
            return () => {
                socket.off('new-group-created');
                socket.off('group-updated');
            };
        }
    }, [socket]);

    const loadGroups = async () => {
        try {
            const response = await axios.get('/api/groups');
            setGroups(response.data);
        } catch (error) {
            console.error('Error loading groups:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleNewGroup = (group) => {
        setGroups(prev => [group, ...prev]);
    };

    const handleGroupUpdate = (updatedGroup) => {
        setGroups(prev => prev.map(g => 
            g.id === updatedGroup.id ? updatedGroup : g
        ));
    };

    const createGroup = async () => {
        if (!newGroup.name.trim()) {
            alert('Group name is required');
            return;
        }
        
        try {
            const response = await axios.post('/api/groups', newGroup);
            setGroups(prev => [response.data.group, ...prev]);
            setShowCreateModal(false);
            setNewGroup({ name: '', description: '', isPrivate: false });
            
            if (socket) {
                socket.emit('group-created', response.data.group);
            }
        } catch (error) {
            alert('Error creating group');
        }
    };

    if (loading) {
        return <div className="group-list-loading">Loading groups...</div>;
    }

    return (
        <>
            <div className="group-list">
                <div className="group-list-header">
                    <h3>Groups</h3>
                    <button 
                        className="create-group-btn"
                        onClick={() => setShowCreateModal(true)}
                    >
                        + New Group
                    </button>
                </div>
                <div className="groups">
                    {groups.length === 0 ? (
                        <div className="empty-groups">
                            <p>No groups yet</p>
                            <button onClick={() => setShowCreateModal(true)}>
                                Create your first group
                            </button>
                        </div>
                    ) : (
                        groups.map(group => (
                            <div
                                key={group.id}
                                className={`group-item ${selectedGroupId === group.id ? 'active' : ''}`}
                                onClick={() => onSelectGroup(group)}
                            >
                                <div className="group-avatar">
                                    {group.group_pic ? (
                                        <img src={group.group_pic} alt={group.name} />
                                    ) : (
                                        <div className="avatar-placeholder">
                                            {group.name[0].toUpperCase()}
                                        </div>
                                    )}
                                </div>
                                <div className="group-info">
                                    <div className="group-name">{group.name}</div>
                                    <div className="group-meta">
                                        {group.member_count} members • {group.is_private ? 'Private' : 'Public'}
                                    </div>
                                </div>
                                {group.user_role && (
                                    <div className={`group-role ${group.user_role}`}>
                                        {group.user_role === 'admin' ? '👑' : 
                                         group.user_role === 'moderator' ? '⭐' : ''}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
            
            {showCreateModal && (
                <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
                    <div className="modal-content" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Create New Group</h3>
                            <button onClick={() => setShowCreateModal(false)}>×</button>
                        </div>
                        <div className="modal-body">
                            <div className="form-group">
                                <label>Group Name *</label>
                                <input
                                    type="text"
                                    value={newGroup.name}
                                    onChange={(e) => setNewGroup({...newGroup, name: e.target.value})}
                                    placeholder="Enter group name"
                                />
                            </div>
                            <div className="form-group">
                                <label>Description</label>
                                <textarea
                                    value={newGroup.description}
                                    onChange={(e) => setNewGroup({...newGroup, description: e.target.value})}
                                    placeholder="What's this group about?"
                                    rows="3"
                                />
                            </div>
                            <div className="form-group">
                                <label className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={newGroup.isPrivate}
                                        onChange={(e) => setNewGroup({...newGroup, isPrivate: e.target.checked})}
                                    />
                                    Private Group (Only invited members can join)
                                </label>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button onClick={() => setShowCreateModal(false)} className="cancel-btn">
                                Cancel
                            </button>
                            <button onClick={createGroup} className="create-btn">
                                Create Group
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default GroupList;