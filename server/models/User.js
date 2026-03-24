import pool from '../config/database.js';
import bcrypt from 'bcryptjs';

class User {
    static async create({ username, email, password, full_name }) {
        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await pool.execute(
            'INSERT INTO users (username, email, password, full_name) VALUES (?, ?, ?, ?)',
            [username, email, hashedPassword, full_name || null]
        );
        return result.insertId;
    }

    static async findByEmail(email) {
        const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
        return rows[0];
    }

    static async findByUsername(username) {
        const [rows] = await pool.execute('SELECT * FROM users WHERE username = ?', [username]);
        return rows[0];
    }

    static async findById(id) {
        const [rows] = await pool.execute(
            `SELECT id, username, email, full_name, profile_pic, bio, status, 
                    is_online, last_seen, created_at 
             FROM users WHERE id = ?`,
            [id]
        );
        return rows[0];
    }

    static async getAllUsers(excludeUserId = null) {
        let query = `SELECT id, username, full_name, email, profile_pic, bio, status, 
                            is_online, last_seen 
                     FROM users`;
        const params = [];
        
        if (excludeUserId) {
            query += ' WHERE id != ?';
            params.push(excludeUserId);
        }
        
        query += ' ORDER BY username ASC';
        
        const [rows] = await pool.execute(query, params);
        return rows;
    }

    static async searchUsers(searchQuery, excludeUserId = null) {
        let query = `SELECT id, username, full_name, email, profile_pic, bio, status,
                            is_online, last_seen
                     FROM users 
                     WHERE (username LIKE ? OR full_name LIKE ? OR email LIKE ?)`;
        const params = [`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`];
        
        if (excludeUserId) {
            query += ' AND id != ?';
            params.push(excludeUserId);
        }
        
        query += ' LIMIT 20';
        
        const [rows] = await pool.execute(query, params);
        return rows;
    }

    static async updateOnlineStatus(userId, isOnline) {
        await pool.execute(
            'UPDATE users SET is_online = ?, last_seen = NOW() WHERE id = ?',
            [isOnline, userId]
        );
    }

    static async updateProfile(userId, updates) {
        const fields = [];
        const values = [];
        
        if (updates.full_name) {
            fields.push('full_name = ?');
            values.push(updates.full_name);
        }
        if (updates.bio) {
            fields.push('bio = ?');
            values.push(updates.bio);
        }
        if (updates.status) {
            fields.push('status = ?');
            values.push(updates.status);
        }
        if (updates.profile_pic) {
            fields.push('profile_pic = ?');
            values.push(updates.profile_pic);
        }
        
        if (fields.length === 0) return false;
        
        values.push(userId);
        const [result] = await pool.execute(
            `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
            values
        );
        
        return result.affectedRows > 0;
    }

    static async validateCredentials(email, password) {
        const user = await this.findByEmail(email);
        if (!user) return null;
        
        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) return null;
        
        return user;
    }
}

export default User;