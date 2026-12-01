import pool from '../../db/database.js';

const CLEAN_BASE_URL = (process.env.CLOUD_RU_AI_URL || 'https://foundation-models.api.cloud.ru/v1').replace(/\/+$/, '');
const DISCUSS_MODEL = process.env.CLOUD_RU_DISCUSS_MODEL || 'GigaChat/GigaChat-4-708B-A41';

export const discussMovieWithAiService = async ({ users_id, message, userName }) => {
    const cleanMessage = String(message || '').trim();
    if (!cleanMessage) {
        const error = new Error('Сообщение не может быть пустым');
        error.statusCode = 400;
        throw error;
    }

    // 1. Загружаем последние 14 сообщений из БД до сохранения текущего вопроса
    const recentHistory = await getProfileDiscussionHistoryService(users_id, 14);

    // 2. Сохраняем сообщение пользователя в БД
    await pool.query(
        `INSERT INTO profile_ai_messages (users_id, role, content) VALUES ($1, 'user', $2)`,
        [users_id, cleanMessage]
    );

    const systemPrompt = `Ты — глубокий, эрудированный киновед и увлекательный собеседник в личном кабинете кино-терминала.
Ты общаешься с пользователем по имени ${userName || 'Киноман'}.
Твоя задача — обсуждать фильмы, режиссёрские приёмы, скрытые смыслы, концовки, мотивацию персонажей и атмосферу картин.
Правила:
1. Отвечай живым, выразительным русским языком, по существу (обычно 3–6 предложений), поддерживая диалог и задавая встречный вопрос по фильму, если это уместно.
2. НЕ возвращай JSON, списки тегов или ссылки на постеры — только чистый разговорный текст (допускается лёгкое форматирование абзацами).
3. Если пользователь просит обсудить фильм без спойлеров — строго избегай спойлеров; если спрашивает про концовку или смысл — разбирай детально.`;

    const messages = [
        { role: 'system', content: systemPrompt },
        ...recentHistory.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: cleanMessage },
    ];

    const baseUrl = CLEAN_BASE_URL
    const model = DISCUSS_MODEL

    const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.CLOUD_RU_AI_KEY}`,
        },
        body: JSON.stringify({
            model,
            messages,
            temperature: 0.75,
            max_tokens: 900,
        }),
    });

    if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`Ошибка AI-модели (${response.status}): ${errText || 'не удалось получить ответ'}`);
    }

    const data = await response.json();
    const choice = Array.isArray(data?.choices) ? data.choices[0] : null;
    const reply = String(choice?.message?.content || '').trim()
        || 'Интересная мысль! Расскажи подробнее, какая сцена в этом фильме зацепила тебя больше всего?';

    // 3. Сохраняем ответ ассистента в БД
    const { rows: savedRows } = await pool.query(
        `INSERT INTO profile_ai_messages (users_id, role, content)
     VALUES ($1, 'assistant', $2)
     RETURNING profile_ai_messages_id AS id, role, content, created_at`,
        [users_id, reply]
    );

    return {
        reply,
        message: savedRows[0],
    };
};


export const getProfileDiscussionHistoryService = async (users_id, limit = 30) => {
    const sql = `
    SELECT profile_ai_messages_id AS id, role, content, created_at
    FROM profile_ai_messages
    WHERE users_id = $1
    ORDER BY created_at DESC, profile_ai_messages_id DESC
    LIMIT $2
  `;
    const { rows } = await pool.query(sql, [users_id, limit]);
    return rows.reverse();
};

export const clearProfileDiscussionHistoryService = async (users_id) => {
    await pool.query(`DELETE FROM profile_ai_messages WHERE users_id = $1`, [users_id]);
    return { message: 'История обсуждений очищена' };
};
