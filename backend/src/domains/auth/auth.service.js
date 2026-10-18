import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../../db/database.js';

export const loginUser = async ({ login, password }) => {
  const sql = `SELECT * FROM users WHERE login = $1`;
  const { rows } = await pool.query(sql, [login]);

  if (rows.length === 0) {
    const error = new Error('Необходимо зарегестрироваться');
    error.statusCode = 401;
    throw error;
  }

  const user = rows[0];
  const isValidPassword = await bcrypt.compare(password, user.password);

  if (!isValidPassword) {
    const error = new Error('Неверный логин или пароль');
    error.statusCode = 401;
    throw error;
  }

  const token = jwt.sign({ users_id: user.users_id, login: user.login }, process.env.JWT_SECRET, { expiresIn: '7d' });

  return {
    token,
    user: {
      users_id: user.users_id,
      login: user.login,
    },
  };
};

export const registerUser = async ({ login, password, secret_question, secret_answer }) => {
  const saltPassword = await bcrypt.genSalt(10);
  const hashPassword = await bcrypt.hash(password, saltPassword);
  const saltAnswer = await bcrypt.genSalt(10);
  const hashAnswer = await bcrypt.hash(secret_answer, saltAnswer);

  const existingUser = await pool.query('SELECT users_id FROM users WHERE login = $1', [login]);
  if (existingUser.rows.length > 0) {
    const error = new Error('Пользователь уже существует');
    error.statusCode = 400;
    throw error;
  }

  const { rows } = await pool.query(
    `INSERT INTO users (login, password, secret_question, secret_answer) VALUES ($1, $2, $3, $4) RETURNING users_id, login`,
    [login, hashPassword, secret_question, hashAnswer]
  );

  const user = rows[0];
  const token = jwt.sign({ users_id: user.users_id, login: user.login }, process.env.JWT_SECRET, { expiresIn: '7d' });

  return {
    token,
    user: {
      users_id: user.users_id,
      login: user.login,
    },
  };
};

export const resetUserPassword = async ({ login, password, secret_answer }) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE login = $1', [login]);

  if (rows.length === 0) {
    const error = new Error('Необходимо зарегестрироваться');
    error.statusCode = 401;
    throw error;
  }

  const user = rows[0];
  const isValidAnswer = await bcrypt.compare(secret_answer, user.secret_answer);

  if (!isValidAnswer) {
    const error = new Error('Ответ неверный');
    error.statusCode = 401;
    throw error;
  }

  const salt = await bcrypt.genSalt(10);
  const newHashPassword = await bcrypt.hash(password, salt);

  await pool.query(`UPDATE users SET password = $1, updated_at = NOW() WHERE users_id = $2`, [newHashPassword, user.users_id]);

  const token = jwt.sign({ users_id: user.users_id, login: user.login }, process.env.JWT_SECRET, { expiresIn: '7d' });

  return {
    token,
    user: {
      users_id: user.users_id,
      login: user.login,
    },
  };
};

export const getUserSecretQuestion = async ({ login }) => {
  const { rows } = await pool.query('SELECT secret_question FROM users WHERE login = $1', [login]);

  if (rows.length === 0) {
    const error = new Error('Пользователь не найден');
    error.statusCode = 404;
    throw error;
  }

  return { secret_question: rows[0].secret_question };
};
