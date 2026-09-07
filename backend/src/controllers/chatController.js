import { getLLMResponse } from '../services/llmService.js';

export const chatWithLLM = async (req, res) => {
    try {
        // Ожидаем от фронтенда текущее сообщение И массив предыдущей истории чата
        const { message, history = [] } = req.body;
        const userName = req.user?.login || `User_${req.user?.users_id || 'Guest'}`;

        if (!message) {
            return res.status(400).json({ error: 'Сообщение обязательно' });
        }

        // Модифицируем системный промпт, добавляя имя авторизованного пользователя
        const systemPrompt = `Ты — дружелюбный Sci-Fi робот-ассистент в неоновом кино-терминале. 
            Ты помогаешь пользователю управлять его библиотекой фильмов.
            Сейчас ты общаешься с пользователем по имени: ${userName}.
            Отвечай кратко (до 2-4 предложений), по делу, но с лёгким юмором.
            Если пользователь спрашивает о фильмах — советуй шедевры, но основывайся на реальных данных в интернете, не ври.
            Если спрашивает о себе — будь вежливым, добрым и помни его имя.`;

        // Формируем правильный массив контекста для LLM:
        const messages = [
            { role: 'system', content: systemPrompt },
            ...history,
            { role: 'user', content: message },
        ];

        // === НАЧАЛО ИЗМЕНЕНИЙ ДЛЯ SSE-СТРИМИНГА МЫСЛЕЙ ===
        
        // 1. Устанавливаем заголовки, чтобы браузер удерживал текстовый поток
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no'); // Отключаем прокси-буферизацию Nginx

        try {
            // 2. Запускаем getLLMResponse и передаем коллбэк для перехвата мыслей
            const result = await getLLMResponse(messages, 'deepseek-ai/DeepSeek-V4-Flash', (reasoningChunk) => {
                // Отправляем буквы размышлений по мере их генерации
                res.write(`data: ${JSON.stringify({ type: 'thinking', chunk: reasoningChunk })}\n\n`);
            });

            // 3. Стрим завершен, отдаем финальный ответ и имя пользователя обратно
            res.write(`data: ${JSON.stringify({ 
                type: 'content', 
                fullText: result.content,
                user: userName 
            })}\n\n`);
            
            res.end(); // Закрываем канал связи

        } catch (error) {
            console.error('LLM Execution Error inside stream:', error);
            res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
            res.end();
        }

    } catch (error) {
        console.error('General Controller Error:', error);
        if (!res.headersSent) {
            return res.status(500).json({ error: 'Ошибка обработки сообщения', message: error.message });
        }
        res.end();
    }
};
