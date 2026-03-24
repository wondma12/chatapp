import React, { useState } from 'react';
import axios from 'axios';
import './Chat.css';

const GroupInfo = ({ group, members, currentUser, socket, onClose, onMemberAdded, onMemberRemoved }) => {
    const [showAddMember, setShowAddMember] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [editingGroup, setEditingGroup] = useState(false);
    const [groupName, setGroupName] = useState(group.name);
    const [groupDescription, setGroupDescription] = useState(group.description || '');
    
    const currentUserMember = members.find(m => m.id === currentUser.id);
    const isAdmin = currentUserMember?.role === 'admin';
    const isModerator = currentUserMember?.role === 'moderator';

    const searchUsers = async () => {
        if (!searchTerm.trim()) {
            setSearchResults([]);
            return;
        }
        
        setLoading(true);
        try {
            const response = await axios.get(`/api/friends/search?query=${searchTerm}`);
            // Filter out current members
            const memberIds = members.map(m => m.id);
            const filtered = response.data.filter(u => !memberIds.includes(u.id));
            setSearchResults(filtered);
        } catch (error) {
            console.error('Error searching users:', error);
        } finally {
            setLoading(false);
        }
    };

    const addMember = async (userId) => {
        try {
            await axios.post(`/api/groups/${group.id}/members`, { userId });
            onMemberAdded();
            setShowAddMember(false);
            setSearchTerm('');
            setSearchResults([]);
            
            if (socket) {
                socket.emit('member-added', { groupId: group.id, userId });
            }
        } catch (error) {
            alert('Error adding member');
        }
    };

    const removeMember = async (userId) => {
        if (!confirm('Are you sure you want to remove this member?')) return;
        
        try {
            await axios.delete(`/api/groups/${group.id}/members/${userId}`);
            onMemberRemoved();
            
            if (socket) {
                socket.emit('member-removed', { groupId: group.id, userId });
            }
        } catch (error) {
            alert('Error removing member');
        }
    };

    const updateRole = async (userId, role) => {
        try {
            await axios.put(`/api/groups/${group.id}/members/${userId}/role`, { role });
            onMemberAdded(); // Refresh members
        } catch (error) {
            alert('Error updating role');
        }
    };

    const updateGroupInfo = async () => {
        try {
            await axios.put(`/api/groups/${group.id}`, {
                name: groupName,
                description: groupDescription
            });
            setEditingGroup(false);
            // Refresh group info
            window.location.reload();
        } catch (error) {
            alert('Error updating group');
        }
    };

    const leaveGroup = async () => {
        if (!confirm('Are you sure you want to leave this group?')) return;
        
        try {
            await axios.delete(`/api/groups/${group.id}/members/${currentUser.id}`);
            onClose();
        } catch (error) {
            alert('Error leaving group');
        }
    };

    const deleteGroup = async () => {
        if (!confirm('Are you sure you want to delete this group? This action cannot be undone.')) return;
        
        try {
            await axios.delete(`/api/groups/${group.id}`);
            onClose();
        } catch (error) {
            alert('Error deleting group');
        }
    };

    return (
        <div className="group-info-panel">
            <div className="group-info-header">
                <h3>Group Info</h3>
                <button className="close-button" onClick={onClose}>×</button>
            </div>
            
            <div className="group-info-content">
                {editingGroup && isAdmin ? (
                    <div className="edit-group-form">
                        <input
                            type="text"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                            placeholder="Group name"
                            className="group-name-input"
                        />
                        <textarea
                            value={groupDescription}
                            onChange={(e) => setGroupDescription(e.target.value)}
                            placeholder="Group description"
                            className="group-desc-input"
                            rows="3"
                        />
                        <div className="form-actions">
                            <button onClick={updateGroupInfo} className="save-btn">Save</button>
                            <button onClick={() => setEditingGroup(false)} className="cancel-btn">Cancel</button>
                        </div>
                    </div>
                ) : (
                    <div className="group-details">
                        <div className="group-name-section">
                            <h2>{group.name}</h2>
                            {isAdmin && (
                                <button onClick={() => setEditingGroup(true)} className="edit-btn">
                                    Edit
                                </button>
                            )}
                        </div>
                        <p className="group-description">{group.description || 'No description'}</p>
                        <div className="group-stats">
                            <div className="stat">
                                <span className="stat-value">{members.length}</span>
                                <span className="stat-label">Members</span>
                            </div>
                            <div className="stat">
                                <span className="stat-value">{group.created_at ? new Date(group.created_at).toLocaleDateString() : 'N/A'}</span>
                                <span className="stat-label">Created</span>
                            </div>
                        </div>
                    </div>
                )}
                
                <div className="members-section">
                    <div className="members-header">
                        <h4>Members ({members.length})</h4>
                        {isAdmin && (
                            <button 
                                className="add-member-btn"
                                onClick={() => setShowAddMember(!showAddMember)}
                            >
                                + Add Member
                            </button>
                        )}
                    </div>
                    
                    {showAddMember && (
                        <div className="add-member-form">
                            <input
                                type="text"
                                placeholder="Search users..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onKeyUp={searchUsers}
                            />
                            {loading && <div className="loading">Searching...</div>}
                            <div className="search-results">
                                {searchResults.map(user => (
                                    <div key={user.id} className="search-result-item">
                                        <div className="user-info">
                                            <div className="user-avatar">
                                                {user.profile_pic ? (
                                                    <img src={user.profile_pic} alt={user.username} />
                                                ) : (
                                                    <div className="avatar-placeholder">
                                                        {user.username[0].toUpperCase()}
                                                    </div>
                                                )}
                                            </div>
                                            <div>
                                                <div className="user-name">{user.full_name || user.username}</div>
                                                <div className="user-username">@{user.username}</div>
                                            </div>
                                        </div>
                                        <button onClick={() => addMember(user.id)} className="add-btn">
                                            Add
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    
                    <div className="members-list">
                        {members.map(member => (
                            <div key={member.id} className="member-item">
                                <div className="member-avatar">
                                    {member.profile_pic ? (
                                        <img src={member.profile_pic} alt={member.username} />
                                    ) : (
                                        <div className="avatar-placeholder">
                                            {member.username[0].toUpperCase()}
                                        </div>
                                    )}
                                    <span className={`status-dot ${member.is_online ? 'online' : 'offline'}`} />
                                </div>
                                <div className="member-info">
                                    <div className="member-name">
                                        {member.full_name || member.username}
                                        {member.id === group.created_by && (
                                            <span className="creator-badge">Creator</span>
                                        )}
                                    </div>
                                    <div className="member-role">{member.role}</div>
                                </div>
                                {isAdmin && member.id !== currentUser.id && (
                                    <div className="member-actions">
                                        <select 
                                            value={member.role}
                                            onChange={(e) => updateRole(member.id, e.target.value)}
                                            className="role-select"
                                        >
                                            <option value="member">Member</option>
                                            <option value="moderator">Moderator</option>
                                            <option value="admin">Admin</option>
                                        </select>
                                        <button 
                                            onClick={() => removeMember(member.id)}
                                            className="remove-member-btn"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
                
                <div className="group-actions">
                    {currentUser.id !== group.created_by && (
                        <button onClick={leaveGroup} className="leave-group-btn">
                            Leave Group
                        </button>
                    )}
                    {isAdmin && (
                        <button onClick={deleteGroup} className="delete-group-btn">
                            Delete Group
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default GroupInfo;