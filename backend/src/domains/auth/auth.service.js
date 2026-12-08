import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../../db/database.js';

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeLogin = (login) => String(login || '').trim().toLowerCase();
const normalizeAnswer = (answer) => String(answer || '').trim().toLowerCase();

const buildAuthResponse = (user) => {
  const token = jwt.sign(
    { users_id: user.users_id, login: user.login },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  return {
    token,
    user: {
      users_id: user.users_id,
      login: user.login,
    },
  };
};

export const loginUser = async ({ login, password }) => {
  const rawLogin = String(login || '').trim();
  const cleanLogin = normalizeLogin(login);

  if (!rawLogin || !password) {
    throw createHttpError('Введите логин и пароль', 400);
  }

  const { rows } = await pool.query(
    'SELECT users_id, login, password FROM users WHERE TRIM(login) = $1 OR LOWER(TRIM(login)) = LOWER($1)',
    [rawLogin]
  );

  if (rows.length === 0) {
    throw createHttpError('Необходимо зарегистрироваться', 401);
  }

  const user = rows[0];
  const isValidPassword = await bcrypt.compare(password, user.password);

  if (!isValidPassword) {
    throw createHttpError('Неверный логин или пароль', 401);
  }

  return buildAuthResponse(user);
};


export const registerUser = async ({ login, password, secret_question, secret_answer }) => {
  const cleanLogin = normalizeLogin(login);
  const cleanAnswer = normalizeAnswer(secret_answer);

  if (!cleanLogin || !password || !secret_question?.trim() || !cleanAnswer) {
    throw createHttpError('Заполните все обязательные поля', 400);
  }

  // Сначала проверяем уникальность, до тяжёлого хеширования
  const existingUser = await pool.query(
    'SELECT users_id FROM users WHERE TRIM(login) = $1 OR LOWER(TRIM(login)) = LOWER($1)',
    [cleanLogin]
  );

  if (existingUser.rows.length > 0) {
    throw createHttpError('Пользователь уже существует', 400);
  }

  const [hashPassword, hashAnswer] = await Promise.all([
    bcrypt.hash(password, 10),
    bcrypt.hash(cleanAnswer, 10),
  ]);

  const { rows } = await pool.query(
    `INSERT INTO users (login, password, secret_question, secret_answer)
     VALUES ($1, $2, $3, $4)
     RETURNING users_id, login`,
    [cleanLogin, hashPassword, secret_question.trim(), hashAnswer]
  );

  return buildAuthResponse(rows[0]);
};

export const resetUserPassword = async ({ login, password, secret_answer }) => {
  const cleanLogin = normalizeLogin(login);
  const cleanAnswer = normalizeAnswer(secret_answer);

  if (!cleanLogin || !password || !cleanAnswer) {
    throw createHttpError('Заполните все обязательные поля', 400);
  }

  const { rows } = await pool.query(
    'SELECT users_id, login, secret_answer FROM users WHERE TRIM(login) = $1 OR LOWER(TRIM(login)) = LOWER($1)',
    [cleanLogin]
  );

  if (rows.length === 0) {
    throw createHttpError('Необходимо зарегистрироваться', 401);
  }

  const user = rows[0];
  const isValidAnswer = await bcrypt.compare(cleanAnswer, user.secret_answer);

  if (!isValidAnswer) {
    throw createHttpError('Ответ неверный', 401);
  }

  const newHashPassword = await bcrypt.hash(password, 10);

  await pool.query(
    'UPDATE users SET password = $1, updated_at = NOW() WHERE users_id = $2',
    [newHashPassword, user.users_id]
  );

  return buildAuthResponse(user);
};

export const getUserSecretQuestion = async ({ login }) => {
  const cleanLogin = normalizeLogin(login);
  if (!cleanLogin) {
    throw createHttpError('Укажите логин', 400);
  }

  const { rows } = await pool.query(
    'SELECT secret_question FROM users WHERE TRIM(login) = $1 OR LOWER(TRIM(login)) = LOWER($1)',
    [cleanLogin]
  );

  if (rows.length === 0) {
    throw createHttpError('Пользователь не найден', 404);
  }

  return { secret_question: rows[0].secret_question };
};
