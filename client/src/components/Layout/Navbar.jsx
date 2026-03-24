import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './Layout.css';

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [showMenu, setShowMenu] = useState(false);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <nav className="navbar">
            <div className="nav-container">
                <Link to="/" className="nav-brand">
                    <span className="brand-icon">💬</span>
                    ChatApp
                </Link>
                
                {user && (
                    <div className="nav-menu">
                        <div className="nav-user-info">
                            <div 
                                className="user-menu-trigger"
                                onClick={() => setShowMenu(!showMenu)}
                            >
                                <div className="user-avatar">
                                    {user.username?.[0]?.toUpperCase() || 'U'}
                                </div>
                                <span className="user-name">{user.username}</span>
                                <span className="dropdown-icon">▼</span>
                            </div>
                            
                            {showMenu && (
                                <div className="user-dropdown">
                                    <div className="dropdown-item">
                                        <strong>{user.full_name || user.username}</strong>
                                    </div>
                                    <div className="dropdown-item email">
                                        {user.email}
                                    </div>
                                    <div className="dropdown-divider"></div>
                                    <button 
                                        onClick={handleLogout}
                                        className="dropdown-item logout-btn"
                                    >
                                        Logout
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </nav>
    );
};

export default Navbar;