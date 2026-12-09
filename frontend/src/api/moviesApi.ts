import { api } from './client';
import { chatApi } from './chatApi';

export interface WatchHistoryPayload {
  movies_id: string;
  users_id?: string;
  status?: 'planned' | 'watching' | 'watched' | 'abandoned' | string;
}

export interface UserMovie {
  movies_id: string;
  title: string;
  year?: number | string;
  poster?: string;
  genres?: string[];
  link?: string;
  status?: string;
  started_at?: string | null;
  finished_at?: string | null;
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
  comment: string | null;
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
}

export interface PersonalPickMovie {
  pick_id: string;
  movies_id: string;
  poster: string | null;
  title: string;
  year: number;
  genres: string[];
  link: string | null;
  comment: string | null;
  reason: string | null;
  pick_status: 'active' | 'watched' | 'dismissed';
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
    genres?: string[] | null;
  }) =>
    api.post<{
      movie: CatalogMovie;
      movies_id: string;
      inserted: boolean;
      alreadyExists: boolean;
    }>('/movies', payload),
  addToWatchHistory: (payload: WatchHistoryPayload) =>
    api.post<{
      watch_history_id: string;
      users_id: string;
      movies_id: string;
      status: string;
      alreadyExists: boolean;
    }>('/movies/watch-history', payload),
  updateStatus: (payload: {
    movies_id: string;
    users_id?: string;
    status: string;
  }) => api.put<{ message: string }>('/movies/watch-history', payload),
  getAllMovies: () => api.get<CatalogMovie[]>('/movies/all'),
  getRandomAiMovie: () => chatApi.getRandomAiMovie(),
  setRecommendation: (
    movieId: string,
    payload: { is_recommended: boolean; recommend_comment?: string | null },
  ) =>
    api.patch<{
      movies_id: string;
      users_id: string;
      status: string;
      is_recommended: boolean;
      recommend_comment: string | null;
    }>(`/movies/${movieId}/recommend`, payload),
  addRatings: (payload: {
    movies_id: string;
    users_id?: string;
    screenplay: number;
    directing: number;
    acting: number;
    atmosphere: number;
    sound: number;
    emotional_impact: number;
    comment?: string | null;
  }) => api.post<{ message: string }>('/movies/ratings', payload),
  getUserRatings: () =>
    api.get<Array<{
      ratings_id: string;
      movies_id: string;
      screenplay: number;
      directing: number;
      acting: number;
      atmosphere: number;
      sound: number;
      emotional_impact: number;
      comment?: string | null;
    }>>('/movies/ratings'),
  getRecommendedMovies: () => api.get<RecommendedMovie[]>('/movies/recommended'),
  getPersonalPicks: () => api.get<PersonalPickMovie[]>('/movies/personal-picks'),
  dismissPersonalPick: (movieId: string) =>
    api.patch<PersonalPickMovie[]>(`/movies/personal-picks/${movieId}/dismiss`, {}),

};
