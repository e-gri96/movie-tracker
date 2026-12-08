import pool from '../../db/database.js';
import { resolveBestPosterAndLink } from '../../services/tmdbService.js';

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
  const sql = `UPDATE watch_history SET status = $1 WHERE movies_id = $2 AND users_id = $3`;

  await pool.query(sql, [status, movies_id, users_id]);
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