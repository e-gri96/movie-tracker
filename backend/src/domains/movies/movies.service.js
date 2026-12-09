import pool from '../../db/database.js';
import { resolveBestPosterAndLink } from '../../services/tmdbService.js';
import { getLLMResponse } from '../../services/llmService.js';

export const AI_LIBRARY_USER_ID =
  process.env.AI_LIBRARY_USER_ID || '2aa88da4-7ad6-438f-98a1-a76c73763ff0';

const WATCH_STATUSES = ['planned', 'watching', 'watched', 'abandoned'];
const DEFAULT_WATCH_STATUS = 'planned';

const createHttpError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeGenreList = (rawValue) => {
  if (!rawValue) return [];

  if (Array.isArray(rawValue)) {
    return rawValue.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof rawValue === 'string') {
    return rawValue
      .split(/[|,;/]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

const normalizeGenreKey = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
    .replace(/[.,!?()]/g, '');

const GENRE_ALIASES = {
  научнаяфантастика: 'Фантастика',
  научный: 'Научный',
  фэнтези: 'Фентези',
  фентези: 'Фентези',
  мелодрама: 'Мелодрама',
  историческаядрама: 'Исторический',
  криминальнаядрама: 'Криминал',
  приключенческий: 'Приключения',
  семейный: 'Семейный',
  биографический: 'Биографический',
  документальный: 'Документальный',
};

const resolveGenreMatch = (rawGenre, genreRows = []) => {
  const requestedKey = normalizeGenreKey(rawGenre);
  if (!requestedKey) return null;

  const aliasName = GENRE_ALIASES[requestedKey];

  const directMatch = genreRows.find((row) => {
    const dbKey = normalizeGenreKey(row.name);
    return dbKey === requestedKey || (aliasName && dbKey === normalizeGenreKey(aliasName));
  });

  if (directMatch) return directMatch;

  return (
    genreRows.find((row) => {
      const dbKey = normalizeGenreKey(row.name);
      return dbKey.includes(requestedKey) || requestedKey.includes(dbKey);
    }) || null
  );
};

const sanitizeMovieTitle = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const cleaned = raw
    .replace(/^(?:фильм|рекомендую|советую|посмотри|посмотрите|подборка)\s*[:\-]?\s*/i, '')
    .replace(/\s*[-–—:]\s*(?:это|подходит|для|если|когда|чтобы|лучше|советую|рекомендую|мне понравится|очень).*$/i, '')
    .replace(/\s*\|\s*.*$/, '')
    .replace(/\s+\((?:год|мелодрама|драма|комедия|триллер|ужасы|приключения|фантастика|криминал)\)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || raw;
};

const normalizeMoviePayload = (movie = {}) => {
  const title = sanitizeMovieTitle(
    movie.title_ru ||
    movie.ru_title ||
    movie.russian_title ||
    movie.localized_title ||
    movie.title ||
    movie.name ||
    movie.original_title ||
    ''
  );

  return {
    title,
    year: Number(
      movie.year ||
      movie.release_year ||
      movie.releaseYear ||
      (movie.date ? new Date(movie.date).getFullYear() : 0) ||
      0
    ),
    link: String(movie.link || movie.url || movie.imdb || '').trim(),
    poster: String(movie.poster || movie.image || movie.poster_url || '').trim(),
    comment: String(
      movie.comment ||
      movie.reason ||
      `Рекомендовано ИИ в библиотеку ${new Date().toISOString().slice(0, 10)}`
    ).trim(),
    genres: normalizeGenreList(
      movie.genres || movie.genres_ru || movie.genres_name || movie.genre || movie.tags
    ),
  };
};

export const getAllMoviesService = async () => {
  const sql = `
    SELECT 
      m.movies_id,
      m.poster,
      m.title,
      m.year,
      COALESCE(ARRAY_AGG(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres,
      m.link,
      m.comment
    FROM movies m
    LEFT JOIN movie_genres mg ON m.movies_id = mg.movies_id
    LEFT JOIN genres g ON mg.genres_id = g.genres_id
    GROUP BY m.movies_id
    ORDER BY m.created_at DESC
  `;

  const { rows } = await pool.query(sql);
  return rows;
};

export const setMovieRecommendationService = async ({
  movies_id,
  users_id,
  is_recommended = true,
  recommend_comment = null,
}) => {
  const isRec = Boolean(is_recommended);
  const comment = isRec && recommend_comment ? String(recommend_comment).trim() : null;

  const sql = `
    UPDATE watch_history
    SET is_recommended = $1,
        recommend_comment = $2
    WHERE movies_id = $3 AND users_id = $4
    RETURNING movies_id, users_id, status, is_recommended, recommend_comment
  `;

  const { rows } = await pool.query(sql, [isRec, comment, movies_id, users_id]);
  return rows[0] || null;
};

export const getMoviesService = async ({ login }) => {
  if (!login) return [];

  const sql = `
    SELECT 
      m.movies_id,
      m.poster,
      m.title,
      m.year,
      COALESCE(ARRAY_AGG(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres,
      m.link,
      ws.status,
      ws.started_at,
      ws.finished_at,
      ws.is_recommended,
      ws.recommend_comment
    FROM watch_history ws
    INNER JOIN users s ON ws.users_id = s.users_id
    INNER JOIN movies m ON ws.movies_id = m.movies_id
    LEFT JOIN movie_genres mg ON m.movies_id = mg.movies_id
    LEFT JOIN genres g ON mg.genres_id = g.genres_id
    WHERE LOWER(s.login) = LOWER($1)
    GROUP BY 
      m.movies_id,
      m.poster,
      m.title,
      m.year,
      m.link,
      ws.status,
      ws.started_at,
      ws.finished_at,
      ws.is_recommended,
      ws.recommend_comment
  `;

  const { rows } = await pool.query(sql, [String(login).trim()]);
  return rows;
};

export const addMoviesService = async ({
  users_id,
  title,
  year,
  link = null,
  comment = null,
  poster = null,
  genres = [],
}) => {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    throw createHttpError('Название фильма обязательно', 400);
  }

  const existing = await pool.query(
    `SELECT movies_id, title, year, link, comment, poster
     FROM movies
     WHERE LOWER(TRIM(title)) = LOWER(TRIM($1))
     LIMIT 1`,
    [cleanTitle]
  );

  if (existing.rows.length > 0) {
    const existingMovie = existing.rows[0];

    if ((!existingMovie.poster && poster) || (!existingMovie.link && link)) {
      const updated = await pool.query(
        `UPDATE movies
         SET poster = COALESCE(NULLIF(poster, ''), $1),
             link = COALESCE(NULLIF(link, ''), $2)
         WHERE movies_id = $3
         RETURNING movies_id, title, year, link, comment, poster`,
        [poster || null, link || null, existingMovie.movies_id]
      );
      const updatedMovie = updated.rows[0] || existingMovie;
      return {
        movie: updatedMovie,
        movies_id: updatedMovie.movies_id,
        inserted: false,
        alreadyExists: true,
      };
    }

    return {
      movie: existingMovie,
      movies_id: existingMovie.movies_id,
      inserted: false,
      alreadyExists: true,
    };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const inserted = await client.query(
      `INSERT INTO movies (users_id, title, year, link, comment, poster)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING movies_id, title, year, link, comment, poster`,
      [
        users_id,
        cleanTitle,
        Number(year) || new Date().getFullYear(),
        link,
        comment,
        poster,
      ]
    );

    const createdMovie = inserted.rows[0];

    if (createdMovie?.movies_id) {
      const { rows: allGenres } = await client.query('SELECT genres_id, name FROM genres');
      const matchedIds = new Set();

      for (const rawGenre of Array.isArray(genres) ? genres : []) {
        const match = resolveGenreMatch(rawGenre, allGenres);
        if (match?.genres_id) {
          matchedIds.add(match.genres_id);
        }
      }

      if (matchedIds.size === 0 && allGenres.length > 0) {
        matchedIds.add(allGenres[0].genres_id);
      }

      for (const genreId of matchedIds) {
        await client.query(
          `INSERT INTO movie_genres (movies_id, genres_id)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [createdMovie.movies_id, genreId]
        );
      }
    }

    await client.query('COMMIT');

    return {
      movie: createdMovie,
      movies_id: createdMovie.movies_id,
      inserted: true,
      alreadyExists: false,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const saveAiMovieRecommendationsService = async (movies = []) => {
  if (!Array.isArray(movies) || movies.length === 0) {
    return { added: [], skipped: [] };
  }

  const saved = [];
  const skipped = [];

  for (const movie of movies) {
    const normalizedMovie = normalizeMoviePayload(movie);
    if (!normalizedMovie.title) continue;

    const targetYear = normalizedMovie.year || new Date().getFullYear();

    const mediaMeta = await resolveBestPosterAndLink(
      normalizedMovie.title,
      targetYear,
      normalizedMovie.poster,
      normalizedMovie.link
    );

    const payload = {
      users_id: AI_LIBRARY_USER_ID,
      title: normalizedMovie.title,
      year: targetYear,
      link: mediaMeta.link || normalizedMovie.link,
      comment: normalizedMovie.comment,
      poster: mediaMeta.poster || normalizedMovie.poster,
      genres: normalizedMovie.genres,
    };

    const result = await addMoviesService(payload);

    if (result.inserted) {
      saved.push({
        movies_id: result.movies_id,
        title: normalizedMovie.title,
        year: payload.year,
        poster: payload.poster,
        link: payload.link,
        genres: normalizedMovie.genres,
      });
    } else {
      skipped.push({
        movies_id: result.movies_id,
        title: normalizedMovie.title,
        year: payload.year,
        poster: result.movie?.poster || payload.poster,
        link: result.movie?.link || payload.link,
        reason: 'already_exists',
      });
    }
  }
  return { added: saved, skipped };
};

export const addRatingsService = async ({
  movies_id,
  users_id,
  screenplay,
  directing,
  acting,
  atmosphere,
  sound,
  emotional_impact,
  comment,
}) => {
  if (!movies_id || !users_id) {
    throw createHttpError('Не указан фильм или пользователь', 400);
  }
  const sql =
    `INSERT INTO ratings 
    (movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment) 
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`

  await pool.query(sql, [
    movies_id,
    users_id,
    screenplay,
    directing,
    acting,
    atmosphere,
    sound,
    emotional_impact,
    comment,
  ]);

  return { message: 'Оценка добавлена' };
};

export const updateStatusService = async ({ movies_id, users_id, status }) => {
  if (!WATCH_STATUSES.includes(status)) {
    throw createHttpError(`Недопустимый статус: ${status}`, 400);
  }

  await pool.query(
    `UPDATE watch_history
     SET status = $1
     WHERE movies_id = $2 AND users_id = $3`,
    [status, movies_id, users_id]
  );

  if (status === 'watched') {
    await pool.query(
      `UPDATE user_personal_picks
       SET status = 'watched', updated_at = NOW()
       WHERE movies_id = $1 AND users_id = $2 AND status = 'active'`,
      [movies_id, users_id]
    );
  }

  return { message: 'Статус обновлён' };
};


export const addWatchHistoryService = async ({
  movies_id,
  users_id,
  status = DEFAULT_WATCH_STATUS,
}) => {
  if (!movies_id || !users_id) {
    throw createHttpError('Не указан фильм или пользователь', 400);
  }

  const validStatus = WATCH_STATUSES.includes(status) ? status : DEFAULT_WATCH_STATUS;
  const movieRes = await pool.query(
    'SELECT title FROM movies WHERE movies_id = $1 LIMIT 1',
    [movies_id]);


  const movieTitle = movieRes.rows[0]?.title || '';
  if (movieTitle) {
    const existingByTitle = await pool.query(
      `SELECT wh.* FROM watch_history wh JOIN movies m ON m.movies_id = wh.movies_id WHERE wh.users_id = $1 AND LOWER(TRIM(m.title)) = LOWER(TRIM($2)) LIMIT 1`,
      [users_id, movieTitle]);

    if (existingByTitle.rows.length > 0) {
      return {
        ...existingByTitle.rows[0],
        alreadyExists: true,
      };
    }
  }
  const inserted = await pool.query(
    `INSERT INTO watch_history (users_id, movies_id, status) VALUES ($1, $2, $3) RETURNING *`,
    [users_id, movies_id, validStatus]
  );
  return {
    ...inserted.rows[0],
    alreadyExists: false,
  };
};
export const getUserRatingsService = async ({ users_id }) => {
  const sql = `SELECT ratings_id, movies_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment FROM ratings WHERE users_id = $1`
  const { rows } = await pool.query(sql, [users_id]);
  return rows;
};
export const getRecommendedMoviesService = async () => {
  const sql = `SELECT  w.watch_history_id, m.movies_id, m.poster, m.title, m.year, COALESCE(ARRAY_AGG(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres, m.link, w.recommend_comment, u.users_id FROM watch_history w INNER JOIN movies m ON m.movies_id = w.movies_id INNER JOIN users u ON u.users_id = w.users_id LEFT JOIN movie_genres mg ON m.movies_id = mg.movies_id LEFT JOIN genres g ON mg.genres_id = g.genres_id WHERE w.is_recommended = true GROUP BY w.watch_history_id, m.movies_id, u.users_id ORDER BY w.watch_history_id DESC LIMIT 10`
  const { rows } = await pool.query(sql);
  return rows;
};

// ============================================================
// ПЕРСОНАЛЬНЫЕ ПОДБОРКИ НА ОСНОВЕ ВКУСОВ И ОПИСАНИЙ ФИЛЬМОВ
// ============================================================
const PERSONAL_PICKS_TARGET = 20;
const PERSONAL_PICKS_MODEL = process.env.CLOUD_RU_AI_MODEL;

const parseJsonFromAiText = (rawText) => {
  const cleaned = String(rawText || '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  const match = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) return null;

  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

const buildUserTasteProfile = async (users_id) => {
  const { rows } = await pool.query(
    `SELECT
       m.movies_id,
       m.title,
       m.year,
       m.comment AS movie_description,
       wh.status,
       wh.is_recommended,
       COALESCE(ARRAY_AGG(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres,
       ROUND(
         (
           COALESCE(r.screenplay, 0) + COALESCE(r.directing, 0) + COALESCE(r.acting, 0) +
           COALESCE(r.atmosphere, 0) + COALESCE(r.sound, 0) + COALESCE(r.emotional_impact, 0)
         )::numeric / 6,
         1
       ) AS avg_rating,
       r.comment AS user_review
     FROM watch_history wh
     INNER JOIN movies m ON m.movies_id = wh.movies_id
     LEFT JOIN movie_genres mg ON m.movies_id = mg.movies_id
     LEFT JOIN genres g ON mg.genres_id = g.genres_id
     LEFT JOIN ratings r ON r.movies_id = m.movies_id AND r.users_id = wh.users_id
     WHERE wh.users_id = $1
     GROUP BY m.movies_id, wh.status, wh.is_recommended, wh.watch_history_id,
              r.screenplay, r.directing, r.acting, r.atmosphere, r.sound, r.emotional_impact, r.comment
     ORDER BY
       (CASE WHEN wh.is_recommended THEN 3 WHEN wh.status = 'watched' THEN 2 ELSE 1 END) DESC,
       avg_rating DESC NULLS LAST,
       wh.watch_history_id DESC
     LIMIT 15`,
    [users_id]
  );

  const genreWeights = new Map();
  for (const row of rows) {
    if (row.status === 'abandoned') continue;
    const weight = (row.is_recommended ? 3 : 1) + (Number(row.avg_rating) >= 7 ? 2 : 0);
    for (const g of row.genres || []) {
      const name = String(g).trim();
      if (name) genreWeights.set(name, (genreWeights.get(name) || 0) + weight);
    }
  }

  const topGenres = [...genreWeights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name]) => name);

  return {
    historyMovies: rows.filter((r) => r.status !== 'abandoned'),
    topGenres,
  };
};

const fetchActivePersonalPicks = async (users_id) => {
  const { rows } = await pool.query(
    `SELECT
       upp.pick_id,
       upp.reason,
       upp.status AS pick_status,
       m.movies_id,
       m.poster,
       m.title,
       m.year,
       m.link,
       m.comment,
       COALESCE(ARRAY_AGG(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres
     FROM user_personal_picks upp
     INNER JOIN movies m ON m.movies_id = upp.movies_id
     LEFT JOIN movie_genres mg ON m.movies_id = mg.movies_id
     LEFT JOIN genres g ON mg.genres_id = g.genres_id
     WHERE upp.users_id = $1
       AND upp.status = 'active'
       AND NOT EXISTS (
         SELECT 1 FROM watch_history wh
         WHERE wh.users_id = $1 AND wh.movies_id = upp.movies_id AND wh.status = 'watched'
       )
     GROUP BY upp.pick_id, upp.reason, upp.status, upp.created_at, m.movies_id
     ORDER BY upp.created_at DESC
     LIMIT $2`,
    [users_id, PERSONAL_PICKS_TARGET]
  );

  return rows;
};

const generateAndSavePersonalPicks = async (users_id, neededCount) => {
  if (neededCount <= 0) return;

  const { historyMovies, topGenres } = await buildUserTasteProfile(users_id);

  // 1. Сначала ищем непросмотренных кандидатов в НАШЕЙ базе movies (с приоритетом по любимым жанрам)
  const { rows: localCandidates } = await pool.query(
    `SELECT
       m.movies_id,
       m.title,
       m.year,
       m.comment,
       COALESCE(ARRAY_AGG(DISTINCT g.name) FILTER (WHERE g.name IS NOT NULL), '{}') AS genres
     FROM movies m
     LEFT JOIN movie_genres mg ON m.movies_id = mg.movies_id
     LEFT JOIN genres g ON mg.genres_id = g.genres_id
     WHERE NOT EXISTS (
       SELECT 1 FROM watch_history wh WHERE wh.users_id = $1 AND wh.movies_id = m.movies_id
     )
     AND NOT EXISTS (
       SELECT 1 FROM user_personal_picks upp WHERE upp.users_id = $1 AND upp.movies_id = m.movies_id
     )
     GROUP BY m.movies_id
     ORDER BY
       (
         SELECT COUNT(*) FROM movie_genres mg2
         INNER JOIN genres g2 ON g2.genres_id = mg2.genres_id
         WHERE mg2.movies_id = m.movies_id AND g2.name = ANY($2::text[])
       ) DESC,
       m.created_at DESC
     LIMIT 50`,
    [users_id, topGenres]
  );

  const tasteSummary = historyMovies.length
    ? historyMovies
      .slice(0, 8)
      .map(
        (m) =>
          `• «${m.title}» (${m.year || '—'}) [${(m.genres || []).join(', ')}]` +
          (m.avg_rating ? ` — оценка ${m.avg_rating}/10` : '') +
          (m.user_review ? `, отзыв: "${m.user_review}"` : '') +
          (m.movie_description ? `, описание: "${String(m.movie_description).slice(0, 140)}"` : '')
      )
      .join('\n')
    : 'История пользователя пока пуста — подбери яркие, высокооценённые и атмосферные фильмы разных жанров.';

  // Если в локальной базе достаточно кандидатов — просим ИИ отобрать лучшие по смыслу и описаниям
  if (localCandidates.length >= neededCount) {
    const candidatesText = localCandidates
      .map(
        (c) =>
          `ID: ${c.movies_id} | «${c.title}» (${c.year}) | Жанры: ${(c.genres || []).join(', ')} | Описание: ${String(c.comment || '').slice(0, 160)}`
      )
      .join('\n');

    const prompt = `Проанализируй вкусы пользователя (любимые темы, настроение, сюжетные мотивы из описаний и оценок):
${tasteSummary}

Выбери из списка кандидатов нашей базы ровно ${neededCount} наиболее подходящих фильмов по смыслу, атмосфере и жанрам:
${candidatesText}

Верни СТРОГО JSON-массив без лишнего текста:
[{"movies_id":"...","reason":"Коротко (1 предложение), почему этот фильм понравится пользователю исходя из его вкусов"}]`;

    try {
      const aiRes = await getLLMResponse(
        [{ role: 'user', content: prompt }],
        PERSONAL_PICKS_MODEL,
        null,
        { temperature: 0.4, maxTokens: 2200 }
      );
      const parsed = parseJsonFromAiText(aiRes.content);
      const validIds = new Set(localCandidates.map((c) => String(c.movies_id)));

      if (Array.isArray(parsed)) {
        let insertedCount = 0;
        for (const item of parsed) {
          const mid = String(item?.movies_id || '').trim();
          if (!validIds.has(mid)) continue;

          await pool.query(
            `INSERT INTO user_personal_picks (users_id, movies_id, reason, status)
             VALUES ($1, $2, $3, 'active')
             ON CONFLICT (users_id, movies_id) DO NOTHING`,
            [users_id, mid, String(item.reason || 'Подобрано под ваш вкус и любимую атмосферу').trim()]
          );
          insertedCount += 1;
          if (insertedCount >= neededCount) break;
        }
        if (insertedCount >= neededCount) return;
      }
    } catch (err) {
      console.error('Ошибка ИИ при ранжировании локальной базы:', err.message);
    }

    // Фолбэк без ИИ: берём топ локальных кандидатов по совпадению жанров
    for (const cand of localCandidates.slice(0, neededCount)) {
      await pool.query(
        `INSERT INTO user_personal_picks (users_id, movies_id, reason, status)
         VALUES ($1, $2, $3, 'active')
         ON CONFLICT (users_id, movies_id) DO NOTHING`,
        [users_id, cand.movies_id, 'Совпадает с вашими любимыми жанрами и настроением в библиотеке']
      );
    }
    return;
  }

  // 2. Внешний подбор (если в нашей базе не хватило непросмотренных фильмов)
  const excludeTitles = historyMovies.map((m) => m.title).join(', ');
  const externalPrompt = `Проанализируй глубокий профиль киновкусов пользователя (сюжеты, атмосферу, темы из описаний и оценок):
${tasteSummary}

Уже в библиотеке (НЕ предлагать): ${excludeTitles || 'нет'}

Порекомендуй ровно ${neededCount} реальных фильмов, которые идеально попадут в этот вкус.
Верни СТРОГО JSON-массив:
[{"title":"Название на русском","year":2020,"genres":["Драма","Триллер"],"reason":"1 предложение, почему зайдёт пользователю"}]`;

  try {
    const aiRes = await getLLMResponse(
      [{ role: 'user', content: externalPrompt }],
      PERSONAL_PICKS_MODEL,
      null,
      { temperature: 0.65, maxTokens: 2500 }
    );
    const parsed = parseJsonFromAiText(aiRes.content);
    if (!Array.isArray(parsed)) return;

    for (const item of parsed.slice(0, neededCount)) {
      const cleanTitle = sanitizeMovieTitle(item?.title);
      if (!cleanTitle) continue;

      const targetYear = Number(item?.year) || new Date().getFullYear();
      const mediaMeta = await resolveBestPosterAndLink(cleanTitle, targetYear, '', '');

      const saved = await addMoviesService({
        users_id: AI_LIBRARY_USER_ID,
        title: cleanTitle,
        year: targetYear,
        link: mediaMeta.link || null,
        poster: mediaMeta.poster || null,
        comment: String(item?.reason || 'Персональная рекомендация на основе анализа вкусов').trim(),
        genres: normalizeGenreList(item?.genres),
      });

      if (saved?.movies_id) {
        await pool.query(
          `INSERT INTO user_personal_picks (users_id, movies_id, reason, status)
           VALUES ($1, $2, $3, 'active')
           ON CONFLICT (users_id, movies_id) DO NOTHING`,
          [users_id, saved.movies_id, String(item?.reason || 'Подобрано специально для вас').trim()]
        );
      }
    }
  } catch (err) {
    console.error('Ошибка внешнего подбора персональных рекомендаций:', err.message);
  }
};

export const getPersonalPicksService = async (users_id) => {
  if (!users_id) return [];

  let activePicks = await fetchActivePersonalPicks(users_id);

  if (activePicks.length < PERSONAL_PICKS_TARGET) {
    await generateAndSavePersonalPicks(users_id, PERSONAL_PICKS_TARGET - activePicks.length);
    activePicks = await fetchActivePersonalPicks(users_id);
  }
  return activePicks;
};

export const dismissPersonalPickService = async ({ users_id, movies_id }) => {
  await pool.query(
    `UPDATE user_personal_picks SET status = 'dismissed', updated_at = NOW() WHERE users_id = $1 AND movies_id = $2`,
    [users_id, movies_id]
  );
  return getPersonalPicksService(users_id);
};