import pool from '../db/database.js';

export const getGenres = async (req, res) => {
    const sql = /* sql */ `
        select * from genres
    `;

    try {

        const { rows } = await pool.query(sql);
        
        const genresList = rows.map(g => ({
            id: g.genres_id,
            name: g.name.toUpperCase()
        }));


        return res.status(200).json(genresList);
    } catch (err) {
        console.log('Критическая ошибка при получении жанров из БД:', err);
        return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
};
