import pool from '../../db/database.js';
import { resolveBestPosterAndLink } from '../../services/tmdbService.js';

export const AI_LIBRARY_USER_ID = 3;

const normalizeGenreList = (rawValue) => {
  if (!rawValue) return [];

  if (Array.isArray(rawValue)) {
    return rawValue
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  if (typeof rawValue === 'string') {
    return rawValue
      .split(/[|,;\/]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
};

const normalizeGenreKey = (value) => String(value || '')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, '')
  .replace(/[_-]+/g, '')
  .replace(/[.,!?()]/g, '');

const GENRE_ALIASES = {
  научнаяфантастика: 'Фантастика',
  научный: 'Научный',
  фэнтези: 'Фентези',
  фентези: 'Фентези',
  мелодрамав: 'Мелодрама',
  историческаядрама: 'Исторический',
  криминальнаядрама: 'Криминал',
  приключенческий: 'Приключения',
  семейный: 'Семейный',
  биографический: 'Биографический',
  документальный: 'Документальный',
};

const resolveGenreMatch = (rawGenre, genreRows = []) => {
  const requestedKey = normalizeGenreKey(rawGenre);
  const aliasName = GENRE_ALIASES[requestedKey];

  const directMatch = genreRows.find((row) => {
    const dbKey = normalizeGenreKey(row.name);
    return dbKey === requestedKey || dbKey === normalizeGenreKey(aliasName);
  });

  if (directMatch) {
    return directMatch;
  }

  return genreRows.find((row) => {
    const dbKey = normalizeGenreKey(row.name);
    return dbKey.includes(requestedKey) || requestedKey.includes(dbKey);
  }) || null;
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
    movie.title_ru
    || movie.ru_title
    || movie.russian_title
    || movie.localized_title
    || movie.title
    || movie.name
    || movie.original_title
    || ''
  );

  return {
    title,
    year: Number(
      movie.year
      || movie.release_year
      || movie.releaseYear
      || (movie.date ? new Date(movie.date).getFullYear() : 0)
      || 0
    ),
    link: String(movie.link || movie.url || movie.imdb || '').trim(),
    poster: String(movie.poster || movie.image || movie.poster_url || '').trim(),
    comment: String(
      movie.comment
      || movie.reason
      || `Рекомендовано ИИ в библиотеку ${new Date().toISOString().slice(0, 10)}`
    ).trim(),
    genres: normalizeGenreList(movie.genres || movie.genres_ru || movie.genres_name || movie.genre || movie.tags),
  };
};

export const getAllMoviesService = async () => {
  const sql = `
    SELECT 
      m.poster,
      m.title,
      m.year,
      ARRAY_AGG(g.name) AS genres,
      m.link,
      m.comment
    FROM movies m
    INNER JOIN movie_genres mg ON m.movies_id = mg.movies_id
    INNER JOIN genres g ON mg.genres_id = g.genres_id
    GROUP BY m.movies_id
  `;

  const { rows } = await pool.query(sql);
  return rows;
};

export const getMoviesService = async ({ login }) => {
  const sql = `
    SELECT 
      m.movies_id,
      m.poster,
      m.title,
      m.year,
      ARRAY_AGG(g.name) AS genres,
      m.link,
      ws.status,
      ws.started_at,
      ws.finished_at
    FROM watch_history ws
    INNER JOIN users s ON ws.users_id = s.users_id
    INNER JOIN movies m ON ws.movies_id = m.movies_id
    INNER JOIN movie_genres mg ON m.movies_id = mg.movies_id
    INNER JOIN genres g ON mg.genres_id = g.genres_id
    WHERE s.login = $1
    GROUP BY m.movies_id, ws.status, ws.started_at, ws.finished_at
  `;

  const { rows } = await pool.query(sql, [login]);
  return rows;
};


export const addMoviesService = async ({ users_id, title, year, link, comment, poster, genres_name, genres }) => {
  const normalizedTitle = String(title || '').trim();
  const normalizedYear = Number(year || 0);

  if (!normalizedTitle) {
    throw new Error('Название фильма обязательно');
  }

  const rawGenres = normalizeGenreList(genres_name || genres);
  const userId = Number(users_id ?? AI_LIBRARY_USER_ID);

  const existingMovieSql = `
    SELECT movies_id
    FROM movies
    WHERE LOWER(TRIM(title)) = LOWER(TRIM($1)) AND users_id = $2
    LIMIT 1
  `;
  const existingMovie = await pool.query(existingMovieSql, [normalizedTitle, userId]);

  if (existingMovie.rows.length > 0) {
    return { message: 'Фильм уже есть в библиотеке', inserted: false, movies_id: existingMovie.rows[0].movies_id };
  }

  const insertMovieSql = `
    INSERT INTO movies (users_id, title, year, link, comment, poster)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING movies_id
  `;

  const { rows: movieRows } = await pool.query(insertMovieSql, [
    userId,
    normalizedTitle,
    normalizedYear,
    String(link || '').trim(),
    String(comment || '').trim(),
    String(poster || '').trim(),
  ]);

  const moviesId = movieRows[0].movies_id;

  for (const genre of rawGenres) {
    const genreListSql = `
      SELECT genres_id, name
      FROM public.genres
    `;
    const genreResult = await pool.query(genreListSql);
    const matchedGenre = resolveGenreMatch(genre, genreResult.rows);

    if (!matchedGenre) {
      continue;
    }

    const genresId = matchedGenre.genres_id;
    const existingRelation = await pool.query(
      `SELECT 1 FROM public.movie_genres WHERE movies_id = $1 AND genres_id = $2 LIMIT 1`,
      [moviesId, genresId],
    );

    if (existingRelation.rows.length === 0) {
      await pool.query(
        `INSERT INTO public.movie_genres (movies_id, genres_id, created_at) VALUES ($1, $2, NOW())`,
        [moviesId, genresId],
      );
    }
  }

  return { message: 'Фильм успешно добавлен', inserted: true, movies_id: moviesId };
};

export const saveAiMovieRecommendationsService = async (movies = []) => {
  if (!Array.isArray(movies) || movies.length === 0) {
    return { added: [], skipped: [] };
  }

  const saved = [];
  const skipped = [];

  for (const movie of movies) {
    const normalizedMovie = normalizeMoviePayload(movie);

    if (!normalizedMovie.title) {
      continue;
    }

    const payload = {
      users_id: AI_LIBRARY_USER_ID,
      title: normalizedMovie.title,
      year: normalizedMovie.year || new Date().getFullYear(),
      link: normalizedMovie.link,
      comment: normalizedMovie.comment,
      poster: normalizedMovie.poster,
      genres: normalizedMovie.genres,
    };

    for (const movie of movies) {
      const normalizedMovie = normalizeMoviePayload(movie);

      if (!normalizedMovie.title) {
        continue;
      }

      const targetYear = normalizedMovie.year || new Date().getFullYear();

      // Приоритетно берём постер с Кинопоиска, а если там нет — из TMDB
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
          genres: normalizedMovie.genres,
        });
      } else {
        skipped.push({
          movies_id: result.movies_id,
          title: normalizedMovie.title,
          year: payload.year,
          reason: 'already_exists',
        });
      }
    }

    return { added: saved, skipped };
  }
};

export const addRatingsService = async ({ movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment }) => {
  const sql = `
    INSERT INTO ratings (movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  `;

  await pool.query(sql, [movies_id, users_id, screenplay, directing, acting, atmosphere, sound, emotional_impact, comment]);
  return { message: 'Оценка добавлена' };
};

export const updateStatusService = async ({ movies_id, users_id, status }) => {
  const sql = `
    UPDATE watch_history
    SET status = $1
    WHERE movies_id = $2 AND users_id = $3
  `;

  await pool.query(sql, [status, movies_id, users_id]);
  return { message: 'Статус обновлён' };
};

const WATCH_STATUSES = ['planned', 'watching', 'watched', 'abandoned'];
const DEFAULT_WATCH_STATUS = 'planned';

export const addWatchHistoryService = async ({
  movies_id,
  users_id,
  status = DEFAULT_WATCH_STATUS,
  started_at = null,
  finished_at = null,
}) => {
  const normalizedMovieId = Number(movies_id);
  const normalizedUserId = Number(users_id);

  if (!normalizedMovieId || !normalizedUserId) {
    throw new Error('movies_id и users_id обязательны для watch_history');
  }

  const normalizedStatus = String(status || '').trim() || DEFAULT_WATCH_STATUS;
  if (!WATCH_STATUSES.includes(normalizedStatus)) {
    throw new Error(
      `Недопустимый status: "${normalizedStatus}". Разрешено: ${WATCH_STATUSES.join(', ')}`
    );
  }

  const existing = await pool.query(
    `SELECT watch_history_id
       FROM public.watch_history
      WHERE movies_id = $1 AND users_id = $2
      LIMIT 1`,
    [normalizedMovieId, normalizedUserId],
  );

  if (existing.rows.length > 0) {
    return {
      message: 'Запись уже существует',
      watch_history_id: existing.rows[0].watch_history_id,
      inserted: false,
    };
  }

  const sql = `
    INSERT INTO public.watch_history
      (movies_id, users_id, status, started_at, finished_at, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
    RETURNING watch_history_id
  `;

  const { rows } = await pool.query(sql, [
    normalizedMovieId,
    normalizedUserId,
    normalizedStatus,
    started_at || null,
    finished_at || null,
  ]);

  return {
    message: 'Запись добавлена в watch_history',
    watch_history_id: rows[0].watch_history_id,
    inserted: true,
  };
};
