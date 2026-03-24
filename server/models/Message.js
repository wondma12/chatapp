import pool from '../config/database.js';

class Message {
    static async create({ senderId, receiverId, groupId, content, messageType = 'text', fileUrl = null, replyTo = null }) {
        const [result] = await pool.execute(
            `INSERT INTO messages (sender_id, receiver_id, group_id, message_type, content, file_url, reply_to) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [senderId, receiverId || null, groupId || null, messageType, content, fileUrl, replyTo]
        );
        return result.insertId;
    }

    static async getById(messageId) {
        const [rows] = await pool.execute(
            `SELECT m.*, u.username, u.full_name, u.profile_pic,
                    (SELECT content FROM messages WHERE id = m.reply_to) as reply_to_content,
                    (SELECT username FROM messages m2 JOIN users u2 ON m2.sender_id = u2.id WHERE m2.id = m.reply_to) as reply_to_username
             FROM messages m
             JOIN users u ON m.sender_id = u.id
             WHERE m.id = ?`,
            [messageId]
        );
        return rows[0];
    }

    static async getPrivateMessages(userId1, userId2, limit = 50, offset = 0) {
        const [rows] = await pool.execute(
            `SELECT m.*, u.username, u.full_name, u.profile_pic,
                    (SELECT reaction FROM message_reactions 
                     WHERE message_id = m.id AND user_id = ?) as my_reaction,
                    (SELECT COUNT(*) FROM message_reactions 
                     WHERE message_id = m.id) as reaction_count,
                    (SELECT content FROM messages WHERE id = m.reply_to) as reply_to_content,
                    (SELECT username FROM messages m2 JOIN users u2 ON m2.sender_id = u2.id WHERE m2.id = m.reply_to) as reply_to_username
             FROM messages m
             JOIN users u ON m.sender_id = u.id
             WHERE ((m.sender_id = ? AND m.receiver_id = ?) 
                    OR (m.sender_id = ? AND m.receiver_id = ?))
                    AND m.group_id IS NULL
                    AND m.is_deleted = FALSE
             ORDER BY m.created_at ASC
             LIMIT ? OFFSET ?`,
            [userId1, userId1, userId2, userId2, userId1, limit, offset]
        );
        return rows;
    }

    static async getGroupMessages(groupId, limit = 50, offset = 0) {
        const [rows] = await pool.execute(
            `SELECT m.*, u.username, u.full_name, u.profile_pic,
                    (SELECT reaction FROM message_reactions 
                     WHERE message_id = m.id AND user_id = ?) as my_reaction,
                    (SELECT COUNT(*) FROM message_reactions 
                     WHERE message_id = m.id) as reaction_count,
                    (SELECT content FROM messages WHERE id = m.reply_to) as reply_to_content,
                    (SELECT username FROM messages m2 JOIN users u2 ON m2.sender_id = u2.id WHERE m2.id = m.reply_to) as reply_to_username
             FROM messages m
             JOIN users u ON m.sender_id = u.id
             WHERE m.group_id = ? AND m.is_deleted = FALSE
             ORDER BY m.created_at ASC
             LIMIT ? OFFSET ?`,
            [userId, groupId, limit, offset]
        );
        return rows;
    }

    static async markAsRead(messageId, userId) {
        const [result] = await pool.execute(
            `UPDATE messages 
             SET is_read = TRUE 
             WHERE id = ? AND (receiver_id = ? OR sender_id = ?)`,
            [messageId, userId, userId]
        );
        return result.affectedRows > 0;
    }

    static async markAsDelivered(messageId) {
        const [result] = await pool.execute(
            `UPDATE messages SET is_delivered = TRUE WHERE id = ?`,
            [messageId]
        );
        return result.affectedRows > 0;
    }

    static async addReaction(messageId, userId, reaction) {
        const [result] = await pool.execute(
            `INSERT INTO message_reactions (message_id, user_id, reaction) 
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE reaction = ?`,
            [messageId, userId, reaction, reaction]
        );
        return result.insertId;
    }

    static async removeReaction(messageId, userId) {
        const [result] = await pool.execute(
            `DELETE FROM message_reactions WHERE message_id = ? AND user_id = ?`,
            [messageId, userId]
        );
        return result.affectedRows > 0;
    }

    static async getReactions(messageId) {
        const [rows] = await pool.execute(
            `SELECT mr.*, u.username, u.full_name, u.profile_pic
             FROM message_reactions mr
             JOIN users u ON mr.user_id = u.id
             WHERE mr.message_id = ?`,
            [messageId]
        );
        return rows;
    }

    static async deleteMessage(messageId, userId, isAdmin = false) {
        let query = `UPDATE messages SET is_deleted = TRUE WHERE id = ?`;
        const params = [messageId];
        
        if (!isAdmin) {
            query += ` AND sender_id = ?`;
            params.push(userId);
        }
        
        const [result] = await pool.execute(query, params);
        return result.affectedRows > 0;
    }

    static async getConversations(userId) {
        const [rows] = await pool.execute(
            `SELECT DISTINCT 
                CASE 
                    WHEN m.group_id IS NOT NULL THEN CONCAT('group_', m.group_id)
                    ELSE CONCAT('private_', LEAST(m.sender_id, m.receiver_id), '_', GREATEST(m.sender_id, m.receiver_id))
                END as conversation_id,
                CASE 
                    WHEN m.group_id IS NOT NULL THEN 'group'
                    ELSE 'private'
                END as type,
                CASE 
                    WHEN m.group_id IS NOT NULL THEN g.name
                    ELSE (SELECT username FROM users WHERE id = IF(m.sender_id = ?, m.receiver_id, m.sender_id))
                END as conversation_name,
                CASE 
                    WHEN m.group_id IS NOT NULL THEN g.group_pic
                    ELSE (SELECT profile_pic FROM users WHERE id = IF(m.sender_id = ?, m.receiver_id, m.sender_id))
                END as conversation_avatar,
                m.content as last_message,
                m.created_at as last_message_time,
                m.sender_id as last_message_sender_id,
                (SELECT COUNT(*) FROM messages 
                 WHERE ((receiver_id = ? AND sender_id = IF(m.sender_id = ?, m.receiver_id, m.sender_id))
                    OR (group_id = m.group_id))
                    AND is_read = FALSE 
                    AND id > COALESCE((SELECT last_read_message_id FROM conversation_participants 
                                       WHERE conversation_id = m.id AND user_id = ?), 0)) as unread_count
             FROM messages m
             LEFT JOIN \`groups\` g ON m.group_id = g.id
             WHERE (m.receiver_id = ? OR m.sender_id = ? OR m.group_id IN 
                   (SELECT group_id FROM group_members WHERE user_id = ?))
               AND m.is_deleted = FALSE
             ORDER BY m.created_at DESC`,
            [userId, userId, userId, userId, userId, userId, userId, userId]
        );
        
        // Deduplicate conversations
        const uniqueConversations = [];
        const seen = new Set();
        
        for (const conv of rows) {
            if (!seen.has(conv.conversation_id)) {
                seen.add(conv.conversation_id);
                uniqueConversations.push(conv);
            }
        }
        
        return uniqueConversations;
    }
}

export default Message;