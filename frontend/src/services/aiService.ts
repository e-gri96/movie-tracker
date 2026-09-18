const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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

/**
 * Отправляет сообщение роботу-ассистенту с сохранением истории контекста
 * @param message Текущий текст сообщения от пользователя
 * @param history Накопленная история переписки (массив ChatMessage)
 */
export const sendChatMessage = async (
    message: string, 
    history: ChatMessage[], 
    onThinking: (chunk: string) => void
): Promise<string> => {
    
    const payload = {
        message: message,
        history: history
    };

    const token = localStorage.getItem('token');

    // Переключаемся на fetch для чтения потока
    const response = await fetch('http://localhost:5000/api/chat', { 
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error('Сбой сети при подключении к ИИ');
    if (!response.body) throw new Error('Канал данных ИИ пуст');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let finalContent = '';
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
                    finalContent = data.fullText; 
                } else if (data.type === 'error') {
                    throw new Error(data.message);
                }
            } catch (e) {
                // Игнорируем неполные строки
            }
        }
    }

    return finalContent;
};

export const fetchGenresList = async (): Promise<Array<{ id: number | string; name: string }>> => {
    const token = localStorage.getItem('token');
    
    const response = await fetch('http://localhost:5000/api/genres', {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}` // Передаем токен для app.get('/api/genres')
        }
    });

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error('Сессия устарела. Пожалуйста, авторизуйтесь снова.');
        }
        throw new Error('Не удалось загрузить список жанров с сервера');
    }
    
    return await response.json();
};


export const createChatSession = async (userId: number, title: string): Promise<ChatSession> => {
    const token = localStorage.getItem('token');

    try {
        const response = await fetch('/api/sessions', {
            method: 'POST',
            headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
            body: JSON.stringify({ userId, title })
        });
        
        if (!response.ok) throw new Error('Сбой сети');
        
        const data = await response.json();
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
        genreIds: Array<number | string> = []
    ): Promise<void> => {
        const token = localStorage.getItem('token');
    try {
        // Защита от NaN при маппинге ID
        const validGenreIds = genreIds
            .map(id => Number(id))
            .filter(id => !isNaN(id));

        const response = await fetch('/api/messages', {
            method: 'POST',
            headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
            body: JSON.stringify({
                sessionId,
                role,
                content,
                genreIds: validGenreIds
            })
        });

        // КРИТИЧЕСКИЙ ФИКС: Если бэкенд вернул 500 или 400, выбрасываем ошибку в catch
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Сервер вернул код ${response.status}: ${JSON.stringify(errData)}`);
        }
    } catch (error) {
        console.error('Ошибка aiService при сохранении сообщения:', error);
        throw error; // Пробрасываем выше, чтобы компонент знал о беде
    }
};


export const fetchChatHistory = async (sessionId: string | number): Promise<any[]> => {
    const token = localStorage.getItem('token');

    try {
        const response = await fetch(`/api/history/${sessionId}`,{
            method: 'GET',
            headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        });
        if (!response.ok) {
            console.error(`Бэкенд ответил ошибкой при загрузке истории. Статус: ${response.status}`);
            return [];
        }
        return await response.json();
    } catch (error) {
        console.error('Ошибка aiService при загрузке истории:', error);
        return [];
    }
};