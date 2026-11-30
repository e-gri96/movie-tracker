import { processChatRequest, createChatSessionService, saveChatMessageService, getChatHistoryService, getRandomAiMovieService } from './chat.service.js';

export const chatWithLLMController = async (req, res) => {
  try {
    const { message, history = [], sessionId } = req.body;
    const userName = req.user?.login;

    await processChatRequest({ message, history, userName, sessionId, res });
  } catch (error) {
    console.error('General Controller Error:', error);
    if (!res.headersSent) {
      return res.status(error.statusCode || 500).json({ error: error.message || 'Ошибка обработки сообщения' });
    }
    res.end();
  }
};

export const createChatSessionController = async (req, res) => {
  const { userId, title } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'Отсутствует обязательное поле: userId' });
  }

  try {
    const session = await createChatSessionService({ userId, title });
    return res.status(201).json(session);
  } catch (err) {
    console.error('❌ ОШИБКА PG ПРИ СОЗДАНИИ СЕССИИ:', err.message);
    return res.status(500).json({ error: 'Не удалось создать сессию чата', details: err.message });
  }
};

export const saveChatMessageController = async (req, res) => {
  const { sessionId, role, content, genreIds, movies } = req.body;

  if (!sessionId || !role || !content) {
    return res.status(400).json({ error: 'Отсутствуют обязательные поля: sessionId, role или content' });
  }

  try {
    const message = await saveChatMessageService({ sessionId, role, content, genreIds, movies });
    return res.status(201).json(message);
  } catch (err) {
    console.error('❌ ОШИБКА PG ПРИ СОХРАНЕНИИ СООБЩЕНИЯ:', err.message);
    return res.status(500).json({ error: 'Не удалось сохранить сообщение', details: err.message });
  }
};

export const getChatHistoryController = async (req, res) => {
  const { sessionId } = req.params;

  if (!sessionId) {
    return res.status(400).json({ error: 'Не указан sessionId' });
  }

  try {
    const history = await getChatHistoryService({ sessionId });
    return res.status(200).json(history);
  } catch (err) {
    console.error('❌ ОШИБКА PG ПРИ ПОЛУЧЕНИИ ИСТОРИИ:', err.message);
    return res.status(500).json({ error: 'Не удалось загрузить историю чата' });
  }
};

export const getRandomAiMovieController = async (req, res, next) => {
  try {
    const movie = await getRandomAiMovieService();
    res.json(movie);
  } catch (error) {
    next(error);
  }
};
