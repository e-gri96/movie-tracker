const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Описываем структуру сообщения, которую понимает бэкенд и LLM
export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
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
