import axios from 'axios';
import OpenAI from 'openai';

const CLOUD_RU_AI_URL = process.env.CLOUD_RU_AI_URL;
const CLOUD_RU_AI_KEY = process.env.CLOUD_RU_AI_KEY || '';

// Добавили третий аргумент — коллбэк onThinking для стриминга мыслей
export const getLLMResponse = async (messages, model = 'deepseek-ai/DeepSeek-V4-Flash', onThinking = null) => {
    if (!CLOUD_RU_AI_KEY) {
        console.warn('Warning: CLOUD_RU_AI_KEY is not defined in environment variables.');
    }

    // ЛОГ 1: Входящие параметры запроса
    console.log('--- [LLM Request Start] ---');
    console.log('Model:', model);
    console.log('URL:', CLOUD_RU_AI_URL);
    console.log('Messages context length:', messages.length);

    try {
        const client = new OpenAI({
            apiKey: CLOUD_RU_AI_KEY,
            baseURL: CLOUD_RU_AI_URL
        });

        const stream = await client.chat.completions.create({
            model: model,
            messages: messages,
            temperature: 0.5,
            max_tokens: 1025,
            stream: true, // Потоковая передача активна
        });

        let fullResponse = '';
        let thinkingProcess = '';

        console.log('--- [AI Thinking Stream Start] ---');

        for await (const chunk of stream) {
            // Извлекаем блок рассуждений (мыслей) DeepSeek V4
            const reasoning = chunk.choices[0]?.delta?.reasoning_content;
            // Извлекаем финальный текст ответа
            const content = chunk.choices[0]?.delta?.content;

            if (reasoning) {
                thinkingProcess += reasoning;
                
                // Если фронтенд/контроллер передал функцию для перехвата мыслей, отдаем чанк туда
                if (typeof onThinking === 'function') {
                    onThinking(reasoning);
                }
                
                // Для отладки в терминале бэкенда (мысли выводятся синим цветом)
                process.stdout.write(`\x1b[36m${reasoning}\x1b[0m`); 
            }
            
            if (content) {
                // Если мысли закончились и пошел основной текст — переводим строку в консоли
                if (thinkingProcess && fullResponse === '') {
                    console.log('\n--- [AI Final Content Stream Start] ---');
                }
                fullResponse += content;
                process.stdout.write(content); // Вывод ответа в консоль
            }
        }

        console.log('\n--- [Stream Finished Successfully] ---');
        
        // Возвращаем объект, содержащий и чистый ответ, и весь лог размышлений
        return {
            content: fullResponse,
            reasoning: thinkingProcess
        };

    } catch (error) {
        console.error('\n--- [LLM Response Error] ---');
        const serverError = error.status 
            ? `Status: ${error.status} - ${error.message}` 
            : (error.response?.data?.error?.message || error.response?.data || error.message);
            
        console.error('DeepSeek Cloud.ru Integration Error:', serverError);
        throw new Error(`AI_SERVER_ERROR: ${typeof serverError === 'object' ? JSON.stringify(serverError) : serverError}`);
    }
};
