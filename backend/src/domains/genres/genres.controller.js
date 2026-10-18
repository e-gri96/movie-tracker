import { getGenresList } from './genres.service.js';

export const getGenresController = async (req, res) => {
  try {
    const genresList = await getGenresList();
    return res.status(200).json(genresList);
  } catch (err) {
    console.log('Критическая ошибка при получении жанров из БД:', err);
    return res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  }
};
