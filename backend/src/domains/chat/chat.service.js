import { getLLMResponse } from '../../services/llmService.js';
import pool from '../../db/database.js';
import { saveAiMovieRecommendationsService } from '../movies/movies.service.js';
import { searchTmdbForPrompt } from '../../services/tmdbService.js';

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
    const found = item.keywords.find((keyword) => lowerText.includes(keyword));
    if (found) {
      fallbackGenres.push(item.genre);
    }
  }

  return [...new Set(fallbackGenres.map((genre) => genre.toLowerCase()))].slice(0, 3);
};

const parseAiMoviePayload = (responseText, requestText) => {
  const fallbackGenres = extractRequestedGenres(requestText);

  if (!responseText || typeof responseText !== 'string') {
    return { answer: '', movies: [], genres: fallbackGenres };
  }

  const cleanedResponse = responseText.trim();
  if (!cleanedResponse) {
    return { answer: '', movies: [], genres: fallbackGenres };
  }

  const rawJson = cleanedResponse.match(/```(?:json)?\s*([\s\(\S\)]*?)\s*```/i)?.[1] || cleanedResponse;

  try {
    const parsed = JSON.parse(rawJson);

    if (Array.isArray(parsed)) {
      return {
        answer: 'Вот подборка фильмов по твоему запросу.',
        movies: parsed,
        genres: fallbackGenres.length ? fallbackGenres : extractCommonGenresFromMovies(parsed),
      };
    }

    if (parsed && typeof parsed === 'object') {
      const alternativeMovies = Array.isArray(parsed.recommendations)
        ? parsed.recommendations
        : Array.isArray(parsed.movies)
          ? parsed.movies
          : [];

      const requestedGenres = Array.isArray(parsed.requested_genres) && parsed.requested_genres.length > 0
        ? [...new Set(parsed.requested_genres.map((g) => String(g).trim().toLowerCase()).filter(Boolean))]
        : fallbackGenres.length > 0
          ? fallbackGenres
          : extractCommonGenresFromMovies(alternativeMovies);

      return {
        answer: typeof parsed.answer === 'string' ? parsed.answer : cleanedResponse,
        movies: alternativeMovies,
        genres: requestedGenres,
      };
    }
  } catch {
    // noop: fallback to plain text extraction if model ignored JSON format.
  }

  const plainTextMovies = parsePlainTextMovieRecommendations(cleanedResponse, requestText);

  return {
    answer: cleanedResponse,
    movies: plainTextMovies,
    genres: fallbackGenres.length ? fallbackGenres : extractCommonGenresFromMovies(plainTextMovies),
  };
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

export const saveChatMessageService = async ({ sessionId, role, content, genreIds, movies }) => {
  const sql = `
    INSERT INTO chat_messages (session_id, role, content, meta_genres, meta_movies)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING chat_messages_id, role, content, meta_genres, meta_movies, created_at;
  `;

  let cleanGenreIds = Array.isArray(genreIds) && genreIds.length > 0
    ? genreIds.map(g => String(g).trim().toLowerCase()).filter(Boolean)
    : null;

  // Если это сообщение пользователя и жанры не пришли со сфер — пробуем вытащить их из текста сообщения
  if (role === 'user' && (!cleanGenreIds || cleanGenreIds.length === 0)) {
    const extracted = extractRequestedGenres(content);
    if (extracted.length > 0) {
      cleanGenreIds = extracted;
    }
  }

  const cleanMovies = Array.isArray(movies) && movies.length > 0
    ? JSON.stringify(movies)
    : null;

  const values = [String(sessionId).trim(), role, content, cleanGenreIds, cleanMovies]

  const { rows } = await pool.query(sql, values);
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
  return rows && rows.length > 0 ? [...rows].reverse() : [];
};

export const processChatRequest = async ({ message, history = [], userName, sessionId, res }) => {
  if (!message) {
    const error = new Error('Сообщение обязательно');
    error.statusCode = 400;
    throw error;
  }

  const preDetectedGenres = extractRequestedGenres(message);
  const tmdbCandidates = await searchTmdbForPrompt(message, preDetectedGenres);
  console.log(`🎬 Найдено кандидатов (TMDB + КП): ${tmdbCandidates.length}`, tmdbCandidates.map(m => `${m.title} (${m.year}) [${m.source}]`))

  const tmdbContextBlock = tmdbCandidates.length > 0
    ? `\n\nАктуальные реальные фильмы из баз TMDB и Кинопоиск под этот запрос (используй их в первую очередь, сохраняя точные title_ru, year, poster и link):\n${JSON.stringify(tmdbCandidates, null, 2)}`
    : '';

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
      "requested_genres": ["нормализованный жанр 1", "жанр 2"],
      "movies": [
        {
          "title_ru": "русское название фильма",
          "title": "русское название фильма",
          "year": 2021,
          "genres": ["жанр 1", "жанр 2"],
          "link": "ссылка из списка TMDB или пустая строка",
          "poster": "ссылка на постер из списка TMDB или пустая строка",
          "comment": "краткое пояснение, почему этот фильм подходит"
        }
      ]
    }
    ВАЖНО: каждый фильм, который ты упоминаешь в поле "answer", ОБЯЗАТЕЛЬНО должен присутствовать отдельным объектом в массиве "movies". Возвращай от 3 до 5 фильмов. Если выше передан список реальных фильмов из TMDB — выбирай лучшие подходящие варианты оттуда и переноси их точные поля "poster" и "link".${tmdbContextBlock}
    В поле "requested_genres" укажи ТОЛЬКО те жанры (в нижнем регистре, в именительном падеже), которые пользователь запросил (если жанры не указаны, а указаны только год, страна или настроение — верни пустой массив [] для "requested_genres", но ОБЯЗАТЕЛЬНО заполни массив "movies" подходящими фильмами!).
    ВАЖНО: каждый фильм, который ты упоминаешь в поле "answer", ОБЯЗАТЕЛЬНО должен присутствовать отдельным объектом в массиве "movies". Возвращай от 3 до 5 фильмов.
    Если в конце этого системного сообщения передан список реальных фильмов из TMDB и Кинопоиска — выбирай лучшие подходящие варианты оттуда и переноси их точные поля "poster" и "link".
    Если запрос вообще не про фильмы (например, пользователь просто здоровается или спрашивает о себе) — возвращай только answer без movies.${tmdbContextBlock}
    Если фильм не найден или рекомендация не является фильмом — возвращай только answer без movies.
    Если спрашивает о себе — будь вежливым, добрым и помни его имя.`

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

  // 1. Если модель вернула пустоту — отдаем заглушку и сразу выходим
  if (!result.content || !result.content.trim()) {
    res.write(`data: ${JSON.stringify({
      type: 'content',
      fullText: 'Я слишком глубоко задумался над этой подборкой и потерял мысль. Попробуй уточнить запрос или выбрать меньше жанров!',
      savedMovies: [],
      user: userName,
    })}\n\n`);
    res.end();
    return;
  }

  // 2. Парсим JSON от нейросети
  const aiPayload = parseAiMoviePayload(result.content, message);

  // 3. Обновляем meta_genres у сообщения пользователя в БД
  if (sessionId && aiPayload.genres?.length > 0) {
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

  // 4. Сохраняем фильмы в библиотеку
  const savedMovies = aiPayload.movies.length > 0
    ? await saveAiMovieRecommendationsService(aiPayload.movies)
    : { added: [], skipped: [] };

  // 5. Когда всё готово и посчитано — отправляем финальный ответ на фронт и закрываем стрим
  res.write(`data: ${JSON.stringify({
    type: 'content',
    fullText: aiPayload.answer || result.content,
    savedMovies: [...savedMovies.added, ...savedMovies.skipped],
    user: userName,
  })}\n\n`);
  res.end();
};

const extractCommonGenresFromMovies = (movies) => {
  if (!Array.isArray(movies) || movies.length === 0) return [];

  const counts = new Map();

  for (const movie of movies) {
    if (!Array.isArray(movie.genres)) continue;
    // Убираем дубли внутри одного фильма
    const uniqueMovieGenres = [...new Set(movie.genres.map((g) => String(g).trim().toLowerCase()).filter(Boolean))];

    for (const genre of uniqueMovieGenres) {
      counts.set(genre, (counts.get(genre) || 0) + 1);
    }
  }

  // Если фильм один — берем до 2 главных жанров
  if (movies.length === 1) {
    return [...counts.keys()].slice(0, 2);
  }

  // Если фильмов несколько — берем только те жанры, которые есть минимум у половины фильмов
  const threshold = Math.ceil(movies.length / 2);
  return [...counts.entries()]
    .filter(([, count]) => count >= threshold)
    .sort((a, b) => b[1] - a[1])
    .map(([genre]) => genre);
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

  // 1. Получаем реальных кандидатов из TMDB и Кинопоиска по случайному настроению
  const candidates = await searchTmdbForPrompt(`посоветуй ${randomSeed}`, []);

  // Перемешиваем кандидатов, чтобы при каждом нажатии выпадали разные фильмы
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

  const baseUrl = (process.env.CLOUD_RU_AI_URL || 'https://foundation-models.api.cloud.ru/v1').replace(/\/+$/, '');

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.CLOUD_RU_AI_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.CLOUD_RU_AI_MODEL || 'deepseek-ai/DeepSeek-V4-Flash',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Выбери один случайный фильм под запрос: ${randomSeed} (вариация #${Math.floor(Math.random() * 1000)})` },
      ],
      temperature: 0.95,
      max_tokens: 1000,
    }),
  });


  if (!response.ok) {
    throw new Error(`Ошибка AI-рандомайзера: ${response.status}`);
  }

  const data = await response.json();
  const choice = Array.isArray(data?.choices) ? data.choices.at(0) : null;
  const rawContent = choice?.message?.content || choice?.message?.reasoning_content || '';
  console.log('[AI Randomizer] Raw AI response:', rawContent);

  // Вырезаем именно первый найденный JSON-объект (jsonMatch!)
  const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
  if (!jsonMatch || !jsonMatch) {
    throw new Error('ИИ вернул ответ не в формате JSON');
  }

  const parsedMovie = JSON.parse(jsonMatch);

  // 2. Сохраняем выпавший фильм в общую таблицу movies (с приоритетом постера Кинопоиска) и получаем movies_id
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

