import { api } from './client';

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
};
