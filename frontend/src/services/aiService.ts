import { chatApi } from '@/api/chatApi';
import { genresApi } from '@/api/genresApi';

// Описываем структуру сообщения, которую понимает бэкенд и LLM
export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface ChatSession {
    id: string;
    title: string;
    created_at?: string;
}

export interface SavedMessage {
    role: 'user' | 'assistant';
    content: string;
    metaGenres?: number[];
}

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

/**
 * Отправляет сообщение роботу-ассистенту с сохранением истории контекста
 * @param message Текущий текст сообщения от пользователя
 * @param history Накопленная история переписки (массив ChatMessage)
 */
export const sendChatMessage = async (
    message: string,
    history: ChatMessage[],
    onThinking: (chunk: string) => void,
    sessionId?: string | null
): Promise<ChatResponse> => {

    const payload = {
        message: message,
        history: history,
        sessionId: sessionId
    };

    const response = await chatApi.streamMessage(payload);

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

            try {
                const data = JSON.parse(cleanLine.slice(6));

                if (data.type === 'thinking') {
                    onThinking(data.chunk);
                } else if (data.type === 'content') {
                    finalContent = data.fullText ?? '';
                    savedMovies = Array.isArray(data.savedMovies) ? data.savedMovies : [];
                } else if (data.type === 'error') {
                    throw new Error(data.message);
                }
            } catch (e) {
                // Игнорируем неполные строки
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


export const createChatSession = async (userId: number, title: string): Promise<ChatSession> => {
    try {
        const data = await chatApi.createSession({ userId, title });
        return Array.isArray(data) ? data[0] : data;
    } catch (error) {
        console.error('Ошибка aiService при создании сессии:', error);
        throw new Error('Не удалось запустить сессию чата');
    }
};


export const saveChatMessageToDb = async (
    sessionId: string,
    role: 'user' | 'assistant',
    content: string,
    genreIds: Array<number | string> = [],
    meta_movies: Array<string> = []
): Promise<void> => {
    try {
        const validGenreIds = genreIds
            .map(id => id)

        await chatApi.saveMessage({
            sessionId,
            role,
            content,
            genreIds: validGenreIds
        });
    } catch (error) {
        console.error('Ошибка aiService при сохранении сообщения:', error);
        throw error;
    }
};


export const fetchChatHistory = async (sessionId: string | number): Promise<any[]> => {
    try {
        return await chatApi.getHistory(sessionId);
    } catch (error) {
        console.error('Ошибка aiService при загрузке истории:', error);
        return [];
    }
};