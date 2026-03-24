import pool from '../config/database.js';

class Friend {
    static async sendRequest(senderId, receiverId, message = '') {
        const [result] = await pool.execute(
            `INSERT INTO friend_requests (sender_id, receiver_id, message) 
             VALUES (?, ?, ?)`,
            [senderId, receiverId, message]
        );
        return result.insertId;
    }

    static async acceptRequest(requestId, senderId, receiverId) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            await connection.execute(
                `UPDATE friend_requests 
                 SET status = 'accepted', updated_at = NOW() 
                 WHERE id = ? AND sender_id = ? AND receiver_id = ?`,
                [requestId, senderId, receiverId]
            );
            
            await connection.execute(
                `INSERT INTO friends (user_id, friend_id, status) 
                 VALUES (?, ?, 'accepted'), (?, ?, 'accepted')`,
                [senderId, receiverId, receiverId, senderId]
            );
            
            await connection.commit();
            return true;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    static async rejectRequest(requestId) {
        const [result] = await pool.execute(
            `UPDATE friend_requests 
             SET status = 'rejected', updated_at = NOW() 
             WHERE id = ?`,
            [requestId]
        );
        return result.affectedRows > 0;
    }

    static async getFriends(userId) {
        const [rows] = await pool.execute(
            `SELECT u.id, u.username, u.full_name, u.email, u.profile_pic, 
                    u.is_online, u.last_seen, u.bio, u.status,
                    f.created_at as friend_since
             FROM friends f
             JOIN users u ON f.friend_id = u.id
             WHERE f.user_id = ? AND f.status = 'accepted'
             ORDER BY u.is_online DESC, u.username ASC`,
            [userId]
        );
        return rows;
    }

    static async getPendingRequests(userId) {
        const [rows] = await pool.execute(
            `SELECT fr.*, u.username, u.full_name, u.profile_pic, u.email
             FROM friend_requests fr
             JOIN users u ON fr.sender_id = u.id
             WHERE fr.receiver_id = ? AND fr.status = 'pending'
             ORDER BY fr.created_at DESC`,
            [userId]
        );
        return rows;
    }

    static async checkPendingRequest(senderId, receiverId) {
        const [rows] = await pool.execute(
            `SELECT * FROM friend_requests 
             WHERE sender_id = ? AND receiver_id = ? AND status = 'pending'`,
            [senderId, receiverId]
        );
        return rows[0];
    }

    static async areFriends(userId1, userId2) {
        const [rows] = await pool.execute(
            `SELECT * FROM friends 
             WHERE user_id = ? AND friend_id = ? AND status = 'accepted'`,
            [userId1, userId2]
        );
        return rows.length > 0;
    }

    static async removeFriend(userId, friendId) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            await connection.execute(
                `DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) 
                 OR (user_id = ? AND friend_id = ?)`,
                [userId, friendId, friendId, userId]
            );
            
            await connection.commit();
            return true;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    static async getSuggestions(userId, limit = 10) {
        const [rows] = await pool.execute(
            `SELECT u.id, u.username, u.full_name, u.email, u.profile_pic, u.bio
             FROM users u
             WHERE u.id != ?
               AND u.id NOT IN (
                   SELECT friend_id FROM friends WHERE user_id = ? AND status = 'accepted'
               )
               AND u.id NOT IN (
                   SELECT sender_id FROM friend_requests WHERE receiver_id = ? AND status = 'pending'
               )
               AND u.id NOT IN (
                   SELECT receiver_id FROM friend_requests WHERE sender_id = ? AND status = 'pending'
               )
             ORDER BY RAND()
             LIMIT ?`,
            [userId, userId, userId, userId, limit]
        );
        return rows;
    }
}

export default Friend;