import { getGenresList } from './genres.service.js';

export const getGenresController = async (req, res, next) => {
  try {
    const genresList = await getGenresList();
    return res.status(200).json(genresList);
  } catch (error) {
    console.error('Ошибка при получении жанров из БД:', error);
    next(error);
  }
};
