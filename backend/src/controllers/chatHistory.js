import pool from '../db/database.js';


export const createChatSession = async (req, res) => {
    const { userId, title } = req.body;

    // Валидация входных данных
    if (!userId) {
        return res.status(400).json({ error: 'Отсутствует обязательное поле: userId' });
    }

    const sql = /* sql */ `
        INSERT INTO chat_sessions (user_id, title)
        VALUES ($1, $2)
        RETURNING chat_sessions_id as "id", user_id as "userId", title, created_at as "createdAt";
    `;

    try {
        // Если title не передан, база подставит дефолтный 'Новый запрос'
        const dbTitle = title && title.trim() ? title : undefined; 
        
        const { rows } = await pool.query(sql, [Number(userId), dbTitle]);
        
        return res.status(201).json(rows[0]);
    } catch (err) {
        console.error('❌ ОШИБКА PG ПРИ СОЗДАНИИ СЕССИИ:', err.message);
        return res.status(500).json({ error: 'Не удалось создать сессию чата', details: err.message });
    }
};

export const saveChatMessage = async (req, res) => {
    const { sessionId, role, content, genreIds } = req.body;

    if (!sessionId || !role || !content) {
        return res.status(400).json({ error: 'Отсутствуют обязательные поля: sessionId, role или content' });
    }

    const sql = /* sql */ `
        INSERT INTO chat_messages (session_id, role, content, meta_genres)
        VALUES ($1, $2, $3, $4)
        RETURNING chat_messages_id, role, content, meta_genres, created_at;
    `;

    try {
        // ИСПРАВЛЕНО: sessionId оставляем строкой (так как это UUID в Postgres)
        const dbSessionId = String(sessionId).trim();

        const cleanGenreIds = Array.isArray(genreIds) 
            ? genreIds.map(id => Number(id)).filter(id => !isNaN(id))
            : [];

        const { rows } = await pool.query(sql, [dbSessionId, role, content, cleanGenreIds]);
        return res.status(201).json(rows[0]);
    } catch (err) {
        console.error('❌ ОШИБКА PG ПРИ СОХРАНЕНИИ СООБЩЕНИЯ:', err.message);
        return res.status(500).json({ error: 'Не удалось сохранить сообщение', details: err.message });
    }
};

export const getChatHistory = async (req, res) => {
    const { sessionId } = req.params;

    if (!sessionId) {
        return res.status(400).json({ error: 'Не указан sessionId' });
    }

    const sql = /* sql */ `
        SELECT role, content, meta_genres as "metaGenres"
        FROM chat_messages
        WHERE session_id = $1
        ORDER BY created_at DESC
        LIMIT 15;
    `;

    try {
        // ИСПРАВЛЕНО: sessionId оставляем строкой для поиска по UUID
        const dbSessionId = String(sessionId).trim();

        const { rows } = await pool.query(sql, [dbSessionId]);
        const orderedHistory = rows && rows.length > 0 ? [...rows].reverse() : [];

        return res.status(200).json(orderedHistory);
    } catch (err) {
        console.error('❌ ОШИБКА PG ПРИ ПОЛУЧЕНИИ ИСТОРИИ:', err.message);
        return res.status(500).json({ error: 'Не удалось загрузить историю чата' });
    }
};

