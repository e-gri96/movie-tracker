import { api } from './client';

export interface WatchHistoryPayload {
  movies_id: string;
  users_id: string;
  status?: string;
}

export interface UserMovie {
  movies_id: string; // было number
  title: string;
  year?: number | string;
  poster?: string;
  genres?: string[];
  link?: string;
  status?: string;
  is_recommended?: boolean;
  recommend_comment?: string | null;
}

export interface CatalogMovie {
  movies_id: string;
  poster: string | null;
  title: string;
  year: number;
  genres: string[];
  link: string | null;
  comment: string | null
}

export interface RecommendedMovie {
  watch_history_id?: string;
  movies_id: string;
  poster: string | null;
  title: string;
  year: number;
  genres: string[];
  link?: string | null;
  recommend_comment: string | null;
  users_id?: string;
  login?: string; // или username, в зависимости от того, что вернул SELECT
}

export const moviesApi = {
  getUserMovies: () => api.get<UserMovie[]>('/movies'),
  addMovie: (payload: {
    users_id?: string;
    title: string;
    year?: number | string | null;
    link?: string | null;
    comment?: string | null;
    poster?: string | null;
    genres_name?: string | string[] | null;
    genres?: string[] | null;
  }) => api.post<{ message: string; inserted: boolean; movies_id: string }>('/movies', payload),
  addToWatchHistory: (payload: WatchHistoryPayload) =>
    api.post<{ message: string; watch_history_id: string; inserted: boolean }>(
      '/movies/watch-history',
      payload,
    ),
  updateStatus: (payload: {
    movies_id: string;
    users_id: string;
    status: string;
  }) => api.put<{ message: string }>('/movies/watch-history', payload),
  getAllMovies: () => api.get<CatalogMovie[]>('/movies/all'),
  getRandomAiMovie: () =>
    api.get<{
      movies_id: string;
      title: string;
      year: number;
      genres: string[];
      link?: string | null;
      poster?: string | null;
      comment?: string | null;
      isAiRandom?: boolean;
    }>('/chat/random'),
  setRecommendation: (
    movieId: string,
    payload: { is_recommended: boolean; recommend_comment?: string | null },
  ) =>
    api.patch<{
      movies_id: string;
      title: string;
      is_recommended: boolean;
      recommend_comment: string | null;
    }>(`/movies/${movieId}/recommend`, payload),
  addRatings: (payload: {
    movies_id: string;
    users_id: string;
    screenplay: number;
    directing: number;
    acting: number;
    atmosphere: number;
    sound: number;
    emotional_impact: number;
    comment?: string | null;
  }) => api.post<{ message: string }>('/movies/ratings', payload),
  getUserRatings: () =>
    api.get<Array<{ ratings_id: string; movies_id: string; comment?: string | null }>>('/movies/ratings'),
  getRecommendedMovies: () => api.get<RecommendedMovie[]>('/movies/recommended'),

};
