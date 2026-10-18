import { api } from './client';

export interface Genre {
  id: number | string;
  name: string;
}

export const genresApi = {
  getAll: () => api.get<Genre[]>('/genres'),
};
