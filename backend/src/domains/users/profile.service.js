import bcrypt from 'bcryptjs';
import pool from '../../db/database.js';

const createHttpError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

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
    return rows[0] || null;
};

export const upsertUserProfileService = async ({
    users_id,
    display_name,
    bio,
    favorite_genre,
    avatar_url,
}) => {
    const normalizeField = (val) => (val !== undefined ? (val ? String(val).trim() : null) : undefined);

    const cleanDisplayName = normalizeField(display_name);
    const cleanBio = normalizeField(bio);
    const cleanGenre = normalizeField(favorite_genre);
    const cleanAvatar = normalizeField(avatar_url);

    const sql = `
    INSERT INTO user_profiles (users_id, display_name, bio, favorite_genre, avatar_url, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    ON CONFLICT (users_id)
    DO UPDATE SET
      display_name = COALESCE($2, user_profiles.display_name),
      bio = COALESCE($3, user_profiles.bio),
      favorite_genre = COALESCE($4, user_profiles.favorite_genre),
      avatar_url = COALESCE($5, user_profiles.avatar_url),
      updated_at = NOW()
    RETURNING *
  `;

    const { rows } = await pool.query(sql, [
        users_id,
        cleanDisplayName ?? null,
        cleanBio ?? null,
        cleanGenre ?? null,
        cleanAvatar ?? null,
    ]);
    return rows[0] || null;
};

export const updateSecuritySettingsService = async ({
    users_id,
    new_password = null,
    secret_question = null,
    secret_answer = null,
}) => {
    const hasNewPassword = Boolean(new_password && String(new_password).trim());
    const hasNewSecret = Boolean(
        secret_question && String(secret_question).trim() &&
        secret_answer && String(secret_answer).trim()
    );

    if (!hasNewPassword && !hasNewSecret) {
        throw createHttpError('Укажите новый пароль или секретный вопрос с ответом', 400);
    }

    const { rows } = await pool.query('SELECT users_id FROM users WHERE users_id = $1', [users_id]);
    if (rows.length === 0) {
        throw createHttpError('Пользователь не найден', 404);
    }

    if (hasNewPassword) {
        const hashed = await bcrypt.hash(String(new_password).trim(), 10);
        await pool.query('UPDATE users SET password = $1, updated_at = NOW() WHERE users_id = $2', [
            hashed,
            users_id,
        ]);
    }

    if (hasNewSecret) {
        const normalizedAnswer = String(secret_answer).trim().toLowerCase();
        const hashedAnswer = await bcrypt.hash(normalizedAnswer, 10);
        await pool.query(
            'UPDATE users SET secret_question = $1, secret_answer = $2, updated_at = NOW() WHERE users_id = $3',
            [String(secret_question).trim(), hashedAnswer, users_id]
        );
    }

    return { message: 'Настройки безопасности обновлены' };
};
