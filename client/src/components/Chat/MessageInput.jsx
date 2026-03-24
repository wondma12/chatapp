import React, { useState, useRef, useEffect } from 'react';
import './Chat.css';

const MessageInput = ({ onSendMessage, onTyping }) => {
    const [message, setMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const inputRef = useRef(null);
    const typingTimeoutRef = useRef(null);

    useEffect(() => {
        // Focus input on component mount
        inputRef.current?.focus();
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (message.trim()) {
            onSendMessage(message);
            setMessage('');
            
            // Clear typing indicator
            if (isTyping) {
                onTyping(false);
                setIsTyping(false);
                if (typingTimeoutRef.current) {
                    clearTimeout(typingTimeoutRef.current);
                }
            }
        }
    };

    const handleChange = (e) => {
        const newMessage = e.target.value;
        setMessage(newMessage);
        
        // Typing indicator logic
        if (!isTyping && newMessage.length > 0) {
            setIsTyping(true);
            onTyping(true);
        }
        
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
        
        typingTimeoutRef.current = setTimeout(() => {
            if (isTyping) {
                setIsTyping(false);
                onTyping(false);
            }
        }, 1000);
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
        }
    };

    return (
        <form className="message-input-form" onSubmit={handleSubmit}>
            <input
                ref={inputRef}
                type="text"
                value={message}
                onChange={handleChange}
                onKeyPress={handleKeyPress}
                placeholder="Type a message..."
                className="message-input"
                autoComplete="off"
            />
            <button 
                type="submit" 
                className="send-button"
                disabled={!message.trim()}
            >
                Send
            </button>
        </form>
    );
};

export default MessageInput;