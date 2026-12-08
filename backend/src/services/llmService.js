import OpenAI from 'openai';

const CLOUD_RU_AI_URL = process.env.CLOUD_RU_AI_URL;
const CLOUD_RU_AI_KEY = process.env.CLOUD_RU_AI_KEY || '';
const CLOUD_RU_AI_MODEL = process.env.CLOUD_RU_AI_MODEL;

const openaiClient = new OpenAI({
    apiKey: CLOUD_RU_AI_KEY,
    baseURL: CLOUD_RU_AI_URL,
});

export const getLLMResponse = async (
    messages,
    model = CLOUD_RU_AI_MODEL,
    onThinking = null,
    { temperature = 0.5, maxTokens = 4096 } = {}
) => {
    if (!CLOUD_RU_AI_KEY) {
        console.warn('Warning: CLOUD_RU_AI_KEY is not defined in environment variables.');
    }

    try {
        const stream = await openaiClient.chat.completions.create({
            model,
            messages,
            temperature,
            max_tokens: maxTokens,
            stream: true,
        });

        let fullResponse = '';
        let thinkingProcess = '';

        for await (const chunk of stream) {
            const reasoning = chunk.choices[0]?.delta?.reasoning_content;
            const content = chunk.choices[0]?.delta?.content;

            if (reasoning) {
                thinkingProcess += reasoning;
                if (typeof onThinking === 'function') {
                    onThinking(reasoning);
                }
            }

            if (content) {
                fullResponse += content;
            }
        }

        return {
            content: fullResponse,
            reasoning: thinkingProcess,
        };
    } catch (error) {
        const serverError = error.status
            ? `Status: ${error.status} - ${error.message}`
            : (error.response?.data?.error?.message || error.response?.data || error.message);

        console.error('DeepSeek Cloud.ru Integration Error:', serverError);
        throw new Error(`AI_SERVER_ERROR: ${typeof serverError === 'object' ? JSON.stringify(serverError) : serverError}`);
    }
};
