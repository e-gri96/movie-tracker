import { api } from './client';

export interface LoginPayload {
  login: string;
  password: string;
}

export interface RegisterPayload extends LoginPayload {
  secret_question: string;
  secret_answer: string;
}

export interface AuthResponse {
  token: string;
  user: {
    users_id: number;
    login: string;
  };
}

export const authApi = {
  login: (payload: LoginPayload) => api.post<AuthResponse>('/auth/login', payload),
  register: (payload: RegisterPayload) => api.post<AuthResponse>('/auth/register', payload),
  resetPassword: (payload: { login: string; password: string; secret_answer: string }) =>
    api.post<AuthResponse>('/auth/reset-password', payload),
  getSecretQuestion: (payload: { login: string }) => api.post<{ secret_question: string }>('/auth/get-secret-question', payload),
};
