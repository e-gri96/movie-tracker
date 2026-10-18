import pool from '../../db/database.js';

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
      m.poster,
      m.title,
      m.year,
      ARRAY_AGG(g.genres_name) AS genres,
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

export const addMoviesService = async ({ users_id, title, year, link, comment, poster, genres_name }) => {
  const genresData = genres_name.split(',');

  const insertMovieSql = `
    INSERT INTO movies (users_id, title, year, link, comment, poster)
    VALUES ($1, $2, $3, $4, $5, $6)
  `;

  await pool.query(insertMovieSql, [users_id, title, year, link, comment, poster]);

  const selectedMovieSql = `SELECT movies_id FROM movies WHERE title = $1`;
  const { rows } = await pool.query(selectedMovieSql, [title]);
  const { movies_id } = rows[0];

  const genreIds = [];

  for (const genre of genresData) {
    const genreSql = `SELECT genres_id FROM genres WHERE genres_name = $1`;
    const genreResult = await pool.query(genreSql, [genre]);
    genreIds.push(genreResult.rows[0].genres_id);
  }

  for (const genres_id of genreIds) {
    await pool.query(`INSERT INTO movie_genres (movies_id, genres_id) VALUES ($1, $2)`, [movies_id, genres_id]);
  }

  return { message: 'Фильм успешно добавлен' };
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
