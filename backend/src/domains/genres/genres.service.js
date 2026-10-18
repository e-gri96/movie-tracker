import pool from '../../db/database.js';

export const getGenresList = async () => {
  const sql = `SELECT * FROM genres`;
  const { rows } = await pool.query(sql);

  return rows.map(g => ({
    id: g.genres_id,
    name: g.name.toUpperCase(),
  }));
};
