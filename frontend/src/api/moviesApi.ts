import { api } from './client';

export interface WatchHistoryPayload {
  movies_id: number;
  users_id: number;
  status?: string;
}

export interface UserMovie {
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
  movies_id?: number;
  title: string;
  year: number;
  genres: string[];
  link?: string;
  comment?: string;
  poster?: string;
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
};
