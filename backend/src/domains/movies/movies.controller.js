import {
  getAllMoviesService,
  getMoviesService,
  addMoviesService,
  addRatingsService,
  updateStatusService,
  addWatchHistoryService,
  setMovieRecommendationService,
  getUserRatingsService
} from './movies.service.js';

export const getAllMoviesController = async (req, res) => {
  try {
    const rows = await getAllMoviesService();

    if (rows.length === 0) {
      return res.status(200).json({ message: 'К сожалению, библиотека еще пуста' });
    }

    return res.status(200).json(rows);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка получения списка фильмов' });
  }
};

export const getMoviesController = async (req, res) => {
  const user = req.body?.login || req.query?.login || req.user?.login || req.user?.username;

  try {
    const rows = await getMoviesService({ login: user });

    if (rows.length === 0) {
      return res.status(200).json([]);
    }

    return res.status(200).json(rows);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка получения фильмов пользователя' });
  }
};

export const addMoviesController = async (req, res) => {
  const payload = req.body;

  try {
    const result = await addMoviesService(payload);
    return res.status(200).json(result);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка добавления фильма' });
  }
};

export const addRatingsController = async (req, res) => {
  try {
    const result = await addRatingsService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка добавления оценки' });
  }
};

export const updateStatusController = async (req, res) => {
  try {
    const result = await updateStatusService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка обновления статуса' });
  }
};

export const addWatchHistoryController = async (req, res) => {
  try {
    const result = await addWatchHistoryService(req.body);
    return res.status(200).json(result);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка добавления фильма в карточку' });
  }
}

export const setMovieRecommendationController = async (req, res) => {
  try {
    const movies_id = Number(req.params.id || req.body?.movies_id);
    if (!movies_id) {
      return res.status(400).json({ error: 'Не указан ID фильма' });
    }

    const result = await setMovieRecommendationService({
      movies_id,
      is_recommended: req.body?.is_recommended ?? true,
      recommend_comment: req.body?.recommend_comment ?? null,
    });

    if (!result) {
      return res.status(404).json({ error: 'Фильм не найден' });
    }

    return res.status(200).json(result);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка обновления рекомендации' });
  }
};

export const getUserRatingsController = async (req, res) => {
  try {
    const users_id = req.user?.users_id;
    const rows = await getUserRatingsService({ users_id });
    return res.status(200).json(rows);
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: 'Ошибка получения оценок пользователя' });
  }
};