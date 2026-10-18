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
};
