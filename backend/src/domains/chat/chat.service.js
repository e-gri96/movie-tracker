import { getLLMResponse } from '../../services/llmService.js';
import pool from '../../db/database.js';
import { saveAiMovieRecommendationsService } from '../movies/movies.service.js';

const normalizeMovieTitle = (title) => String(title || '')
  .replace(/[*_~]/g, '')
  .replace(/^[«\"'“”]+|[«\"'“”]+$/g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s+\((\d{4})\)$/, '')
  .replace(/[.,!?]+$/g, '')
  .trim();

const extractRequestedGenres = (requestText) => {
  const fallbackGenres = [];
  const genresBlock = String(requestText || '').match(/жанры?\s*[:\-]?\s*([А-Яа-яЁё, /]+?)(?:\.|\?|!|$)/i);

  if (genresBlock?.[1]) {
    fallbackGenres.push(...genresBlock[1].split(/[\s,]+/).filter(Boolean));
  }

  const keywordMap = [
    { keywords: ['мистика', 'мистический', 'ужас'], genre: 'мистика' },
    { keywords: ['семейный', 'семья', 'детский'], genre: 'семейный' },
    { keywords: ['военный', 'война'], genre: 'военный' },
    { keywords: ['триллер'], genre: 'триллер' },
    { keywords: ['драма'], genre: 'драма' },
    { keywords: ['комедия'], genre: 'комедия' },
    { keywords: ['приключения', 'приключенческий'], genre: 'приключения' },
  ];

  for (const item of keywordMap) {
    const found = item.keywords.find((keyword) => String(requestText || '').toLowerCase().includes(keyword.toLowerCase()));
    if (found) {
      fallbackGenres.push(item.genre);
    }
  }

  return [...new Set(fallbackGenres.map((genre) => genre.toLowerCase()))].slice(0, 3);
};

const parsePlainTextMovieRecommendations = (responseText, requestText) => {
  const sanitizedText = String(responseText || '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const matches = [...sanitizedText.matchAll(/(?:^|[\n•\-–—*\s])(?:\d+[.)]\s*)?([А-Яа-яЁёA-Za-z0-9«»\"“”'’ .,'—-]+?)\s*\((\d{4})\)/g)];

  if (!matches.length) {
    return [];
  }

  const requestedGenres = extractRequestedGenres(requestText);
  const uniqueMovies = [];

  for (const match of matches.slice(0, 5)) {
    const rawTitle = normalizeMovieTitle(match[1]);
    const year = Number(match[2]);

    if (!rawTitle || !year || uniqueMovies.some((movie) => movie.title_ru === rawTitle && movie.year === year)) {
      continue;
    }

    uniqueMovies.push({
      title_ru: rawTitle,
      title: rawTitle,
      year,
      genres: requestedGenres.length ? requestedGenres : ['драма'],
      link: '',
      poster: '',
      comment: 'Рекомендация добавлена автоматически из текста ответа ИИ.',
    });
  }

  return uniqueMovies;
};

const parseAiMoviePayload = (responseText, requestText) => {
  if (!responseText || typeof responseText !== 'string') {
    return { answer: '', movies: [] };
  }

  const cleanedResponse = responseText.trim();

  if (!cleanedResponse) {
    return { answer: '', movies: [] };
  }

  const rawJson = cleanedResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1] || cleanedResponse;

  try {
    const parsed = JSON.parse(rawJson);

    if (Array.isArray(parsed)) {
      return { answer: 'Вот подборка фильмов по твоему запросу.', movies: parsed };
    }

    if (parsed && typeof parsed === 'object') {
      const alternativeMovies = Array.isArray(parsed.recommendations)
        ? parsed.recommendations
        : Array.isArray(parsed.movies)
          ? parsed.movies
          : [];

      return {
        answer: typeof parsed.answer === 'string' ? parsed.answer : cleanedResponse,
        movies: alternativeMovies,
      };
    }
  } catch {
    // noop: fallback to plain text extraction if model ignored JSON format.
  }

  const plainTextMovies = parsePlainTextMovieRecommendations(cleanedResponse, requestText);

  if (plainTextMovies.length) {
    return {
      answer: cleanedResponse,
      movies: plainTextMovies,
    };
  }

  return { answer: cleanedResponse, movies: [] };
};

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
    Если пользователь просит подобрать или найти фильм, всегда отвечай ТОЛЬКО валидным JSON без лишнего текста.
    ВАЖНО: название фильма в поле "title" должно быть на русском языке.
    Если у фильма есть русское название — используй именно его.
    ВАЖНО: возвращай массив из нескольких фильмов, если их действительно несколько и они подходят под запрос.
    Структура JSON:
    {
      "answer": "короткий текст ответа пользователю",
      "movies": [
        {
          "title_ru": "русское название фильма",
          "title": "русское название фильма",
          "year": 2021,
          "genres": ["жанр 1", "жанр 2"],
          "link": "https://...",
          "poster": "https://...",
          "comment": "краткое пояснение, почему этот фильм подходит"
        }
      ]
    }
    Если фильм не найден или рекомендация не является фильмом — возвращай только answer без movies.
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

  const aiPayload = parseAiMoviePayload(result.content, message);
  const savedMovies = aiPayload.movies.length > 0 ? await saveAiMovieRecommendationsService(aiPayload.movies) : { added: [], skipped: [] };

  res.write(`data: ${JSON.stringify({
    type: 'content',
    fullText: aiPayload.answer || result.content,
    savedMovies: savedMovies.added,
    user: userName,
  })}\n\n`);
  res.end();
};
