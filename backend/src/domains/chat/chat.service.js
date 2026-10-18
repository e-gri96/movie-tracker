import { getLLMResponse } from '../../services/llmService.js';
import pool from '../../db/database.js';

export const createChatSessionService = async ({ userId, title }) => {
  const sql = `
    INSERT INTO chat_sessions (user_id, title)
    VALUES ($1, $2)
    RETURNING chat_sessions_id as "id", user_id as "userId", title, created_at as "createdAt";
  `;

  const dbTitle = title && title.trim() ? title : undefined;
  const { rows } = await pool.query(sql, [Number(userId), dbTitle]);
  return rows[0];
};

export const saveChatMessageService = async ({ sessionId, role, content, genreIds }) => {
  const sql = `
    INSERT INTO chat_messages (session_id, role, content, meta_genres)
    VALUES ($1, $2, $3, $4)
    RETURNING chat_messages_id, role, content, meta_genres, created_at;
  `;

  const cleanGenreIds = Array.isArray(genreIds)
    ? genreIds.map(id => Number(id)).filter(id => !Number.isNaN(id))
    : [];

  const { rows } = await pool.query(sql, [String(sessionId).trim(), role, content, cleanGenreIds]);
  return rows[0];
};

export const getChatHistoryService = async ({ sessionId }) => {
  const sql = `
    SELECT role, content, meta_genres as "metaGenres"
    FROM chat_messages
    WHERE session_id = $1
    ORDER BY created_at DESC
    LIMIT 15;
  `;

  const { rows } = await pool.query(sql, [String(sessionId).trim()]);
  return rows && rows.length > 0 ? [...rows].reverse() : [];
};

export const processChatRequest = async ({ message, history = [], userName, res }) => {
  if (!message) {
    const error = new Error('Сообщение обязательно');
    error.statusCode = 400;
    throw error;
  }

  const systemPrompt = `Ты — дружелюбный робот-ассистент в кино-терминале. 
    Ты помогаешь пользователю управлять его библиотекой фильмов.
    Сейчас ты общаешься с пользователем по имени: ${userName}.
    Отвечай кратко (до 2-4 предложений), по делу, но с лёгким юмором.
    Если пользователь спрашивает о фильмах — советуй шедевры, но основывайся на реальных данных в интернете, не ври.
    Если спрашивает о себе — будь вежливым, добрым и помни его имя.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: message },
  ];

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const result = await getLLMResponse(messages, 'deepseek-ai/DeepSeek-V4-Flash', (reasoningChunk) => {
    res.write(`data: ${JSON.stringify({ type: 'thinking', chunk: reasoningChunk })}\n\n`);
  });

  res.write(`data: ${JSON.stringify({ type: 'content', fullText: result.content, user: userName })}\n\n`);
  res.end();
};
