const db = require('../utils/db.include');

const publicUserFields = `user_id, username, email, bio, date_of_birth,
    profile_picture_url, created_at`;

async function findById(userId) {
    const [users] = await db.execute(
        `SELECT ${publicUserFields} FROM USER WHERE user_id = ?`,
        [userId],
    );
    return users[0] ?? null;
}

async function findByEmail(email) {
    const [users] = await db.execute(
        `SELECT user_id, username, email, password, bio, date_of_birth,
                profile_picture_url, created_at
         FROM USER
         WHERE email = ?`,
        [email],
    );
    return users[0] ?? null;
}

async function create(user) {
    const [result] = await db.execute(
        `INSERT INTO USER (username, email, password, bio, date_of_birth, profile_picture_url)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            user.username,
            user.email,
            user.password,
            user.bio,
            user.date_of_birth,
            user.profile_picture_url,
        ],
    );
    return findById(result.insertId);
}

async function update(userId, profile) {
    await db.execute(
        `UPDATE USER
         SET username = ?, email = ?, bio = ?, date_of_birth = ?, profile_picture_url = ?
         WHERE user_id = ?`,
        [
            profile.username,
            profile.email,
            profile.bio,
            profile.date_of_birth,
            profile.profile_picture_url,
            userId,
        ],
    );
    return findById(userId);
}

async function remove(userId) {
    const [result] = await db.execute(
        'DELETE FROM USER WHERE user_id = ?',
        [userId],
    );
    return result.affectedRows > 0;
}

async function updatePassword(userId, oldPassword, newPassword) {
    await db.execute(
        'UPDATE USER SET password = ? WHERE user_id = ? AND password = ?',
        [newPassword, userId, oldPassword],
    );
}

module.exports = {
    findById,
    findByEmail,
    create,
    update,
    remove,
    updatePassword,
};
