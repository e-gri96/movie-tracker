import bcrypt from 'bcryptjs';
import pool from '../../db/database.js';

export const getUserProfileService = async (users_id) => {
    const sql = `
    SELECT 
      u.users_id,
      u.login,
      u.secret_question,
      p.display_name,
      p.bio,
      p.favorite_genre,
      p.avatar_url,
      p.updated_at
    FROM users u
    LEFT JOIN user_profiles p ON u.users_id = p.users_id
    WHERE u.users_id = $1
    LIMIT 1
  `;
    const { rows } = await pool.query(sql, [users_id]);
    return rows || null;
};

export const upsertUserProfileService = async ({
    users_id,
    display_name = null,
    bio = null,
    favorite_genre = null,
    avatar_url = null,
}) => {
    const sql = `
    INSERT INTO user_profiles (users_id, display_name, bio, favorite_genre, avatar_url, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    ON CONFLICT (users_id)
    DO UPDATE SET
      display_name = EXCLUDED.display_name,
      bio = EXCLUDED.bio,
      favorite_genre = EXCLUDED.favorite_genre,
      avatar_url = EXCLUDED.avatar_url,
      updated_at = NOW()
    RETURNING *
  `;
    const { rows } = await pool.query(sql, [
        users_id,
        display_name ? String(display_name).trim() : null,
        bio ? String(bio).trim() : null,
        favorite_genre ? String(favorite_genre).trim() : null,
        avatar_url ? String(avatar_url).trim() : null,
    ]);
    return rows;
};

export const updateSecuritySettingsService = async ({
    users_id,
    current_password,
    new_password = null,
    secret_question = null,
    secret_answer = null,
}) => {
    const { rows } = await pool.query(`SELECT * FROM users WHERE users_id = $1`, [users_id]);
    if (!rows.length) {
        const err = new Error('Пользователь не найден');
        err.statusCode = 404;
        throw err;
    }

    const user = rows;
    const isValid = await bcrypt.compare(current_password, user.password);
    if (!isValid) {
        const err = new Error('Неверный текущий пароль');
        err.statusCode = 401;
        throw err;
    }

    if (new_password && new_password.trim()) {
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(new_password.trim(), salt);
        await pool.query(`UPDATE users SET password = $1 WHERE users_id = $2`, [hashed, users_id]);
    }

    if (secret_question && secret_answer && secret_answer.trim()) {
        const salt = await bcrypt.genSalt(10);
        const hashedAnswer = await bcrypt.hash(secret_answer.trim(), salt);
        await pool.query(
            `UPDATE users SET secret_question = $1, secret_answer = $2 WHERE users_id = $3`,
            [secret_question.trim(), hashedAnswer, users_id]
        );
    }

    return { message: 'Настройки безопасности обновлены' };
};
