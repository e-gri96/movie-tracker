import { getLLMResponse } from '../../services/llmService.js';
import pool from '../../db/database.js';
import { saveAiMovieRecommendationsService } from '../movies/movies.service.js';
import { searchTmdbForPrompt } from '../../services/tmdbService.js';
import { normalizeGenresInput } from '../genres/genres.service.js';

const normalizeMovieTitle = (title) => String(title || '')
  .replace(/[*_~]/g, '')
  .replace(/^[«"'“”]+|[«"'“”]+$/g, '')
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
    { keywords: ['мистик', 'ужас', 'страшн', 'побоят'], genre: 'ужасы' },
    { keywords: ['семейн', 'семь', 'детск'], genre: 'семейный' },
    { keywords: ['военн', 'войн'], genre: 'военный' },
    { keywords: ['триллер', 'напряжен'], genre: 'триллер' },
    { keywords: ['драм', 'поплака', 'грустн', 'слез', 'тяжел'], genre: 'драма' },
    { keywords: ['мелодрам', 'любов', 'романтик'], genre: 'мелодрама' },
    { keywords: ['комеди', 'посмеят', 'весел', 'ржат', 'юмор'], genre: 'комедия' },
    { keywords: ['приключен'], genre: 'приключения' },
    { keywords: ['фантастик', 'космос', 'будущ'], genre: 'фантастика' },
    { keywords: ['боевик', 'экшн', 'перестрел'], genre: 'боевик' },
    { keywords: ['детектив', 'расследован'], genre: 'детектив' },
    { keywords: ['криминал', 'мафи', 'гангстер'], genre: 'криминал' },
    { keywords: ['вестерн', 'ковбо'], genre: 'вестерн' },
  ];

  const lowerText = String(requestText || '').toLowerCase();
  for (const item of keywordMap) {
    if (item.keywords.some((keyword) => lowerText.includes(keyword))) {
      fallbackGenres.push(item.genre);
    }
  }

  return [...new Set(fallbackGenres.map((genre) => genre.toLowerCase()))].slice(0, 3);
};

const extractCommonGenresFromMovies = (movies) => {
  if (!Array.isArray(movies) || movies.length === 0) return [];

  const counts = new Map();

  for (const movie of movies) {
    if (!Array.isArray(movie.genres)) continue;
    const uniqueMovieGenres = [...new Set(movie.genres.map((g) => String(g).trim().toLowerCase()).filter(Boolean))];

    for (const genre of uniqueMovieGenres) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }

  if (movies.length === 1) {
    return [...counts.keys()].slice(0, 2);
  }

  const threshold = Math.ceil(movies.length / 2);
  return [...counts.entries()]
    .filter(([, count]) => count >= threshold)
    .sort((a, b) => b[1] - a[1])
    .map(([genre]) => genre);
};

const parsePlainTextMovieRecommendations = (responseText, baseGenres) => {
  const sanitizedText = String(responseText || '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const matches = [...sanitizedText.matchAll(/(?:^|[\n•\-–—*\s])(?:\d+[.)]\s*)?([А-Яа-яЁёA-Za-z0-9«»"“”'’ .,'—-]+?)\s*\((\d{4})\)/g)];
  if (!matches.length) return [];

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
      genres: baseGenres.length ? baseGenres : ['драма'],
      link: '',
      poster: '',
      comment: 'Рекомендация добавлена автоматически из текста ответа ИИ.',
    });
  }

  return uniqueMovies;
};

const parseAiMoviePayload = (responseText, knownGenres = []) => {
  if (!responseText || typeof responseText !== 'string') {
    return { answer: '', movies: [], genres: knownGenres };
  }

  const cleanedResponse = responseText.trim();
  if (!cleanedResponse) {
    return { answer: '', movies: [], genres: knownGenres };
  }

  const rawJson = cleanedResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1] || cleanedResponse;

  try {
    const parsed = JSON.parse(rawJson);

    if (Array.isArray(parsed)) {
      return {
        answer: 'Вот подборка фильмов по твоему запросу.',
        movies: parsed,
        genres: knownGenres.length ? knownGenres : extractCommonGenresFromMovies(parsed),
      };
    }

    if (parsed && typeof parsed === 'object') {
      const movies = Array.isArray(parsed.recommendations)
        ? parsed.recommendations
        : Array.isArray(parsed.movies)
          ? parsed.movies
          : [];

      const aiGenres = Array.isArray(parsed.requested_genres)
        ? parsed.requested_genres.map((g) => String(g).trim().toLowerCase()).filter(Boolean)
        : [];

      const finalGenres = knownGenres.length > 0
        ? knownGenres
        : aiGenres.length > 0
          ? [...new Set(aiGenres)]
          : extractCommonGenresFromMovies(movies);

      return {
        answer: typeof parsed.answer === 'string' ? parsed.answer : cleanedResponse,
        movies,
        genres: finalGenres,
      };
    }
  } catch {
    // fallback на парсинг обычного текста
  }

  const plainTextMovies = parsePlainTextMovieRecommendations(cleanedResponse, knownGenres);

  return {
    answer: cleanedResponse,
    movies: plainTextMovies,
    genres: knownGenres.length ? knownGenres : extractCommonGenresFromMovies(plainTextMovies),
  };
};

export const createChatSessionService = async ({ userId, title }) => {
  const sql = `
    INSERT INTO chat_sessions (user_id, title)
    VALUES ($1, $2)
    RETURNING chat_sessions_id as "id", user_id as "userId", title, created_at as "createdAt";
  `;
  const dbTitle = title?.trim() ? title.trim() : undefined;
  const { rows } = await pool.query(sql, [Number(userId), dbTitle]);
  return rows[0];
};

export const saveChatMessageService = async ({ sessionId, role, content, genreIds, movies }) => {
  const sql = `
    INSERT INTO chat_messages (session_id, role, content, meta_genres, meta_movies)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING chat_messages_id, role, content, meta_genres, meta_movies, created_at;
  `;

  let cleanGenres = await normalizeGenresInput(genreIds);

  if (role === 'user' && cleanGenres.length === 0) {
    cleanGenres = extractRequestedGenres(content);
  }

  const cleanMovies = Array.isArray(movies) && movies.length > 0 ? JSON.stringify(movies) : null;

  const { rows } = await pool.query(sql, [
    String(sessionId).trim(),
    role,
    content,
    cleanGenres.length > 0 ? cleanGenres : null,
    cleanMovies,
  ]);
  return rows[0];
};

export const getChatHistoryService = async ({ sessionId }) => {
  const sql = `
    SELECT role, content,
           meta_genres as "metaGenres",
           meta_movies as "metaMovies"
    FROM chat_messages
    WHERE session_id = $1
    ORDER BY created_at DESC
    LIMIT 15;
  `;

  const { rows } = await pool.query(sql, [String(sessionId).trim()]);
  return rows?.length > 0 ? [...rows].reverse() : [];
};

export const processChatRequest = async ({ message, history = [], genres = [], userName, sessionId, onThinking }) => {
  if (!message) {
    const error = new Error('Сообщение обязательно');
    error.statusCode = 400;
    throw error;
  }

  const explicitGenres = await normalizeGenresInput(genres);
  const textGenres = extractRequestedGenres(message);
  const detectedGenres = [...new Set([...explicitGenres, ...textGenres])];

  const tmdbCandidates = await searchTmdbForPrompt(message, detectedGenres);

  const genresHint = detectedGenres.length > 0
    ? `\nОбязательные жанры, выбранные пользователем: ${detectedGenres.join(', ')}. Все рекомендованные фильмы ДОЛЖНЫ соответствовать этим жанрам.`
    : '';

  const tmdbContextBlock = tmdbCandidates.length > 0
    ? `\n\nАктуальные реальные фильмы из баз TMDB и Кинопоиск под этот запрос (используй их в первую очередь, сохраняя точные title_ru, year, poster и link):\n${JSON.stringify(tmdbCandidates, null, 2)}`
    : '';

  const systemPrompt = `Ты — дружелюбный робот-ассистент в кино-терминале.
Ты помогаешь пользователю управлять его библиотекой фильмов.
Сейчас ты общаешься с пользователем по имени: ${userName || 'Киноман'}.
Отвечай кратко (2–4 предложения), по делу, с лёгким юмором.${genresHint}

Если пользователь просит подобрать или найти фильм, отвечай ТОЛЬКО валидным JSON без лишнего текста и markdown-разметки:
{
  "answer": "короткий текст ответа пользователю",
  "requested_genres": ["нормализованный жанр 1", "жанр 2"],
  "movies": [
    {
      "title_ru": "русское название фильма",
      "title": "русское название фильма",
      "year": 2021,
      "genres": ["жанр 1", "жанр 2"],
      "link": "ссылка из списка кандидатов или пустая строка",
      "poster": "ссылка на постер из списка кандидатов или пустая строка",
      "comment": "краткое пояснение, почему этот фильм подходит"
    }
  ]
}

Правила:
1. Названия фильмов в "title" и "title_ru" — строго на русском языке.
2. Возвращай от 3 до 5 фильмов. Каждый фильм, упомянутый в "answer", обязан быть в массиве "movies".
3. В "requested_genres" укажи запрошенные жанры в нижнем регистре и именительном падеже (или [], если жанры не заданы).
4. Если запрос не о фильмах (приветствие, вопрос о себе и т.д.) — верни JSON только с полем "answer" и пустым массивом "movies": [].${tmdbContextBlock}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: message },
  ];

  const result = await getLLMResponse(messages, 'GigaChat/GigaChat-4-708B-A41', onThinking);

  if (!result.content?.trim()) {
    return {
      fullText: 'Я слишком глубоко задумался над этой подборкой и потерял мысль. Попробуй уточнить запрос или выбрать меньше жанров!',
      savedMovies: [],
      user: userName,
    };
  }

  const aiPayload = parseAiMoviePayload(result.content, detectedGenres);

  if (sessionId && aiPayload.genres.length > 0) {
    await pool.query(
      `UPDATE chat_messages
       SET meta_genres = $1
       WHERE chat_messages_id = (
         SELECT chat_messages_id
         FROM chat_messages
         WHERE session_id = $2 AND role = 'user'
         ORDER BY created_at DESC
         LIMIT 1
       )`,
      [aiPayload.genres, String(sessionId).trim()]
    ).catch((err) => console.error('Ошибка обновления meta_genres:', err));
  }

  const savedMovies = aiPayload.movies.length > 0
    ? await saveAiMovieRecommendationsService(aiPayload.movies)
    : { added: [], skipped: [] };

  return {
    fullText: aiPayload.answer || result.content,
    savedMovies: [...savedMovies.added, ...savedMovies.skipped],
    user: userName,
  };
};

const RANDOM_MOOD_SEEDS = [
  'атмосферный триллер с неожиданной развязкой',
  'захватывающая научная фантастика с высоким рейтингом',
  'яркая новинка кино 2025 или 2026 года',
  'сильная психологическая драма, которая держит до титров',
  'стильный детектив или неонуар',
  'небанальное корейское или японское кино',
  'умная комедия или сатира с отличным рейтингом',
  'приключенческое кино с потрясающей атмосферой',
];

export const getRandomAiMovieService = async () => {
  const randomSeed = RANDOM_MOOD_SEEDS[Math.floor(Math.random() * RANDOM_MOOD_SEEDS.length)];
  const candidates = await searchTmdbForPrompt(`посоветуй ${randomSeed}`, []);
  const shuffled = [...candidates].sort(() => Math.random() - 0.5).slice(0, 8);

  const candidatesText = shuffled.length
    ? `\nСписок кандидатов из TMDB и Кинопоиска:\n${shuffled
      .map(
        (m, idx) =>
          `${idx + 1}. "${m.title}" (${m.year || '?'}) | Жанры: ${(m.genres || []).join(', ')} | Рейтинг: ${m.rating || '—'} | Постер: ${m.poster || 'нет'} | Ссылка: ${m.link || 'нет'}`
      )
      .join('\n')}`
    : '';

  const systemPrompt = `Ты — киноэксперт-рандомайзер. Выбери ОДИН самый интересный и небанальный фильм под настроение: "${randomSeed}".
Верни ответ СТРОГО в формате валидного JSON без markdown-обёртки:
{
  "title_ru": "Название на русском",
  "title": "Название на русском",
  "year": 2024,
  "genres": ["жанр1", "жанр2"],
  "link": "точная ссылка из списка кандидатов",
  "poster": "точный URL постера из списка кандидатов",
  "comment": "Короткая интригующая причина посмотреть этот фильм (1-2 предложения, без спойлеров)."
}${candidatesText}`;

  const result = await getLLMResponse(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Выбери один случайный фильм под запрос: ${randomSeed} (вариация #${Math.floor(Math.random() * 1000)})` },
    ],
    undefined,
    null,
    { temperature: 0.95, maxTokens: 1000 }
  );

  const rawContent = result.content || result.reasoning || '';
  const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
  if (!jsonMatch?.[0]) {
    throw new Error('ИИ вернул ответ не в формате JSON');
  }

  const parsedMovie = JSON.parse(jsonMatch[0]);
  const saveResult = await saveAiMovieRecommendationsService([parsedMovie]);
  const savedRecord = saveResult.added?.[0] || saveResult.skipped?.[0] || null;

  return {
    movies_id: savedRecord?.movies_id || null,
    title: parsedMovie.title_ru || parsedMovie.title,
    year: Number(parsedMovie.year) || new Date().getFullYear(),
    genres: Array.isArray(parsedMovie.genres) ? parsedMovie.genres : [],
    link: parsedMovie.link || '',
    poster: parsedMovie.poster || '',
    comment: parsedMovie.comment || '',
    isAiRandom: true,
  };
};
