import { chatApi, type ChatMessage, type ChatSession, type DbChatMessage } from '@/api/chatApi';
import { genresApi } from '@/api/genresApi';

export type { ChatMessage, ChatSession, DbChatMessage };

export interface RecommendedMovie {
    title?: string;
    title_ru?: string;
    year?: number | string | null;
    genres?: string[] | null;
    link?: string | null;
    poster?: string | null;
    comment?: string | null;
    movies_id?: number;
    [key: string]: unknown;
}

export interface ChatResponse {
    text: string;
    savedMovies: RecommendedMovie[];
}

export const sendChatMessage = async (
    message: string,
    history: ChatMessage[],
    onThinking: (chunk: string) => void,
    options?: {
        sessionId?: string | null;
        genres?: Array<number | string>;
    }
): Promise<ChatResponse> => {
    const response = await chatApi.streamMessage({
        message,
        history,
        sessionId: options?.sessionId ?? null,
        genres: options?.genres ?? [],
    });

    if (!response.body) throw new Error('Канал данных ИИ пуст');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let finalContent = '';
    let savedMovies: RecommendedMovie[] = [];
    let buffer = '';

    while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
            const cleanLine = line.trim();
            if (!cleanLine || !cleanLine.startsWith('data: ')) continue;

            let data: any;
            try {
                data = JSON.parse(cleanLine.slice(6));
            } catch {
                continue;
            }

            if (data.type === 'thinking') {
                onThinking(data.chunk);
            } else if (data.type === 'content') {
                finalContent = data.fullText ?? '';
                savedMovies = Array.isArray(data.savedMovies) ? data.savedMovies : [];
            } else if (data.type === 'error') {
                throw new Error(data.message || 'Ошибка при генерации ответа ИИ');
            }
        }
    }

    return {
        text: finalContent,
        savedMovies,
    };
};

export const fetchGenresList = async (): Promise<Array<{ id: number | string; name: string }>> => {
    try {
        return await genresApi.getAll();
    } catch (error: any) {
        if (error?.status === 401) {
            throw new Error('Сессия устарела. Пожалуйста, авторизуйтесь снова.');
        }
        throw new Error('Не удалось загрузить список жанров с сервера');
    }
};
