import pool from '../../db/database.js';

export const getGenresList = async () => {
  const { rows } = await pool.query(
    'SELECT genres_id, name FROM genres ORDER BY name ASC'
  );

  return rows.map((g) => ({
    id: g.genres_id,
    name: g.name.toUpperCase(),
  }));
};

// Универсальный резолвер: превращает массив ID или названий в массив нормализованных имён ['драма', 'комедия']
export const normalizeGenresInput = async (rawGenres) => {
  if (!Array.isArray(rawGenres) || rawGenres.length === 0) {
    return [];
  }

  const numericIds = rawGenres
    .map((item) => (typeof item === 'object' && item !== null ? item.id : item))
    .filter((val) => Number.isInteger(Number(val)))
    .map(Number);

  const stringNames = rawGenres
    .map((item) => (typeof item === 'object' && item !== null ? item.name : item))
    .filter((val) => typeof val === 'string' && !Number.isInteger(Number(val)))
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);

  if (numericIds.length > 0) {
    const { rows } = await pool.query(
      'SELECT name FROM genres WHERE genres_id = ANY($1::int[])',
      [numericIds]
    );
    for (const row of rows) {
      stringNames.push(row.name.trim().toLowerCase());
    }
  }

  return [...new Set(stringNames)];
};
