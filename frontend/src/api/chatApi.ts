import { api, streamRequest } from './client';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatSession {
  id: string;
  title: string;
  created_at?: string;
}

export interface DbChatMessage {
  role: 'user' | 'assistant';
  content: string;
  metaGenres?: Array<number | string> | null;
  metaMovies?: Array<Record<string, unknown>> | null;
}

export interface StreamChatPayload {
  message: string;
  history: ChatMessage[];
  sessionId?: string | null;
  genres?: Array<number | string>;
}

export const chatApi = {
  streamMessage: (payload: StreamChatPayload) =>
    streamRequest('/chat', 'POST', payload),
  createSession: (payload: { userId: number; title: string }) =>
    api.post<ChatSession>('/chat/sessions', payload),
  saveMessage: (payload: {
    sessionId: string | number;
    role: 'user' | 'assistant';
    content: string;
    genreIds?: Array<number | string>;
    movies?: Array<Record<string, unknown>>;
  }) => api.post('/chat/messages', payload),
  getHistory: (sessionId: string | number) =>
    api.get<DbChatMessage[]>(`/chat/sessions/${sessionId}/messages`),
  getRandomAiMovie: () =>
    api.get<{
      movies_id: number | null;
      title: string;
      year: number;
      genres: string[];
      link: string;
      poster: string;
      comment: string;
      isAiRandom: boolean;
    }>('/chat/random'),
};
