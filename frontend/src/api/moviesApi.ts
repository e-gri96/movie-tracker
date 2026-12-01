import { api } from './client';

export interface WatchHistoryPayload {
  movies_id: number;
  users_id: number;
  status?: string;
}

export interface UserMovie {
  movies_id: number;
  poster?: string | null;
  title: string;
  year?: number | null;
  genres?: string[] | null;
  link?: string | null;
  status?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  comment?: string | null;
}

export interface CatalogMovie {
  movies_id: number | null;
  poster: string | null;
  title: string;
  year: number;
  genres: string[];
  link: string | null;
  comment: string | null;
  is_recommended?: boolean;
  recommend_comment?: string | null;
}

export const moviesApi = {
  getUserMovies: () => api.get<UserMovie[]>('/movies'),
  addMovie: (payload: {
    users_id?: number;
    title: string;
    year?: number | string | null;
    link?: string | null;
    comment?: string | null;
    poster?: string | null;
    genres_name?: string | string[] | null;
    genres?: string[] | null;
  }) => api.post<{ message: string; inserted: boolean; movies_id: number }>('/movies', payload),
  addToWatchHistory: (payload: WatchHistoryPayload) =>
    api.post<{ message: string; watch_history_id: number; inserted: boolean }>(
      '/movies/watch-history',
      payload,
    ),
  updateStatus: (payload: {
    movies_id: number;
    users_id: number;
    status: string;
  }) => api.put<{ message: string }>('/movies/watch-history', payload),
  getAllMovies: () => api.get<CatalogMovie[]>('/movies/all'),
  getRandomAiMovie: () =>
    api.get<{
      movies_id: number | null;
      title: string;
      year: number;
      genres: string[];
      link?: string;
      poster?: string;
      comment?: string;
      isAiRandom?: boolean;
    }>('/chat/random'),
  setRecommendation: (
    movieId: number,
    payload: { is_recommended: boolean; recommend_comment?: string | null },
  ) =>
    api.patch<{
      movies_id: number;
      title: string;
      is_recommended: boolean;
      recommend_comment: string | null;
    }>(`/movies/${movieId}/recommend`, payload),
  addRatings: (payload: {
    movies_id: number;
    users_id: number;
    screenplay: number;
    directing: number;
    acting: number;
    atmosphere: number;
    sound: number;
    emotional_impact: number;
    comment?: string | null;
  }) => api.post<{ message: string }>('/movies/ratings', payload),
  getUserRatings: () =>
    api.get<Array<{ ratings_id: number; movies_id: number; comment?: string | null }>>('/movies/ratings'),

};
