import pool from '../config/database.js';

class Group {
    static async create({ name, description, createdBy, isPrivate = false }) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            const [result] = await connection.execute(
                `INSERT INTO \`groups\` (name, description, created_by, is_private) 
                 VALUES (?, ?, ?, ?)`,
                [name, description || '', createdBy, isPrivate]
            );
            
            const groupId = result.insertId;
            
            await connection.execute(
                `INSERT INTO group_members (group_id, user_id, role) 
                 VALUES (?, ?, 'admin')`,
                [groupId, createdBy]
            );
            
            await connection.commit();
            return groupId;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }

    static async addMember(groupId, userId, role = 'member') {
        const [result] = await pool.execute(
            `INSERT INTO group_members (group_id, user_id, role) 
             VALUES (?, ?, ?)`,
            [groupId, userId, role]
        );
        return result.insertId;
    }

    static async removeMember(groupId, userId) {
        const [result] = await pool.execute(
            `DELETE FROM group_members WHERE group_id = ? AND user_id = ?`,
            [groupId, userId]
        );
        return result.affectedRows > 0;
    }

    static async isMember(groupId, userId) {
        const [rows] = await pool.execute(
            `SELECT * FROM group_members WHERE group_id = ? AND user_id = ?`,
            [groupId, userId]
        );
        return rows.length > 0;
    }

    static async getGroups(userId) {
        const [rows] = await pool.execute(
            `SELECT g.*, 
                    (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as member_count,
                    u.username as creator_name,
                    (SELECT role FROM group_members WHERE group_id = g.id AND user_id = ?) as user_role
             FROM \`groups\` g
             JOIN group_members gm ON g.id = gm.group_id
             JOIN users u ON g.created_by = u.id
             WHERE gm.user_id = ?
             ORDER BY g.created_at DESC`,
            [userId, userId]
        );
        return rows;
    }

    static async getGroupMembers(groupId) {
        const [rows] = await pool.execute(
            `SELECT u.id, u.username, u.full_name, u.email, u.profile_pic, u.is_online, u.last_seen,
                    gm.role, gm.joined_at
             FROM group_members gm
             JOIN users u ON gm.user_id = u.id
             WHERE gm.group_id = ?
             ORDER BY gm.role = 'admin' DESC, u.username ASC`,
            [groupId]
        );
        return rows;
    }

    static async updateRole(groupId, userId, role) {
        const [result] = await pool.execute(
            `UPDATE group_members 
             SET role = ? 
             WHERE group_id = ? AND user_id = ?`,
            [role, groupId, userId]
        );
        return result.affectedRows > 0;
    }

    static async getGroupById(groupId) {
        const [rows] = await pool.execute(
            `SELECT g.*, u.username as creator_name
             FROM \`groups\` g
             JOIN users u ON g.created_by = u.id
             WHERE g.id = ?`,
            [groupId]
        );
        return rows[0];
    }

    static async updateGroup(groupId, { name, description }) {
        const [result] = await pool.execute(
            `UPDATE \`groups\` SET name = ?, description = ? WHERE id = ?`,
            [name, description, groupId]
        );
        return result.affectedRows > 0;
    }

    static async deleteGroup(groupId) {
        const [result] = await pool.execute(`DELETE FROM \`groups\` WHERE id = ?`, [groupId]);
        return result.affectedRows > 0;
    }
}

export default Group;