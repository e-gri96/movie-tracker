import {
  getAllMoviesService,
  getMoviesService,
  addMoviesService,
  addRatingsService,
  updateStatusService,
  addWatchHistoryService,
  setMovieRecommendationService,
  getUserRatingsService,
  getRecommendedMoviesService,
  getPersonalPicksService,
  dismissPersonalPickService
} from './movies.service.js';

export const getAllMoviesController = async (req, res, next) => {
  try {
    const rows = await getAllMoviesService();
    return res.status(200).json(rows);
  } catch (error) {
    next(error);
  }
};

export const getMoviesController = async (req, res, next) => {
  const login = req.query?.login || req.user?.login || req.user?.username || req.body?.login;

  try {
    const rows = await getMoviesService({ login });
    return res.status(200).json(rows);
  } catch (error) {
    next(error);
  }
};

export const addMoviesController = async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      users_id: req.user?.users_id || req.body?.users_id,
    };
    const result = await addMoviesService(payload);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const addRatingsController = async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      users_id: req.user?.users_id || req.body?.users_id,
    };
    const result = await addRatingsService(payload);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const updateStatusController = async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      users_id: req.user?.users_id || req.body?.users_id,
    };
    const result = await updateStatusService(payload);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const addWatchHistoryController = async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      users_id: req.user?.users_id || req.body?.users_id,
    };
    const result = await addWatchHistoryService(payload);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const setMovieRecommendationController = async (req, res, next) => {
  try {
    const movies_id = String(req.params.id || req.body?.movies_id || '').trim();
    const users_id = String(req.user?.users_id || req.body?.users_id || '').trim();

    if (!movies_id) {
      return res.status(400).json({ error: 'Не указан ID фильма' });
    }
    if (!users_id) {
      return res.status(401).json({ error: 'Не указан ID пользователя' });
    }

    const result = await setMovieRecommendationService({
      movies_id,
      users_id,
      is_recommended: req.body?.is_recommended ?? true,
      recommend_comment: req.body?.recommend_comment ?? null,
    });

    if (!result) {
      return res.status(404).json({ error: 'Фильм не найден в библиотеке пользователя' });
    }

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getUserRatingsController = async (req, res, next) => {
  try {
    const users_id = req.user?.users_id;
    const rows = await getUserRatingsService({ users_id });
    return res.status(200).json(rows);
  } catch (error) {
    next(error);
  }
};

export const getRecommendedMoviesController = async (req, res, next) => {
  try {
    const rows = await getRecommendedMoviesService();
    return res.status(200).json(rows);
  } catch (error) {
    next(error);
  }
};

export const getPersonalPicksController = async (req, res, next) => {
  try {
    const users_id = req.user?.users_id;
    if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

    const picks = await getPersonalPicksService(users_id);
    return res.status(200).json(picks);
  } catch (error) {
    next(error);
  }
};

export const dismissPersonalPickController = async (req, res, next) => {
  try {
    const users_id = req.user?.users_id;
    const movies_id = String(req.params.id || '').trim();
    if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });
    if (!movies_id) return res.status(400).json({ error: 'Не указан ID фильма' });

    const updatedPicks = await dismissPersonalPickService({ users_id, movies_id });
    return res.status(200).json(updatedPicks);
  } catch (error) {
    next(error);
  }
};