import {
  processChatRequest,
  createChatSessionService,
  saveChatMessageService,
  getChatHistoryService,
  getRandomAiMovieService,
} from './chat.service.js';

export const chatWithLLMController = async (req, res) => {
  const { message, history = [], sessionId, genres = [] } = req.body;
  const userName = req.user?.login;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  try {
    const payload = await processChatRequest({
      message,
      history,
      genres,
      userName,
      sessionId,
      onThinking: (chunk) => {
        res.write(`data: ${JSON.stringify({ type: 'thinking', chunk })}\n\n`);
      },
    });

    res.write(`data: ${JSON.stringify({ type: 'content', ...payload })}\n\n`);
    res.end();
  } catch (error) {
    console.error('Chat SSE Error:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: error.message || 'Ошибка обработки сообщения' })}\n\n`);
    res.end();
  }
};

export const createChatSessionController = async (req, res, next) => {
  const { userId, title } = req.body;
  if (!userId) {
    return res.status(400).json({ error: 'Отсутствует обязательное поле: userId' });
  }

  try {
    const session = await createChatSessionService({ userId, title });
    return res.status(201).json(session);
  } catch (error) {
    next(error);
  }
};

export const saveChatMessageController = async (req, res, next) => {
  const { sessionId, role, content, genreIds, movies } = req.body;
  if (!sessionId || !role || !content) {
    return res.status(400).json({ error: 'Отсутствуют обязательные поля: sessionId, role или content' });
  }

  try {
    const message = await saveChatMessageService({ sessionId, role, content, genreIds, movies });
    return res.status(201).json(message);
  } catch (error) {
    next(error);
  }
};

export const getChatHistoryController = async (req, res, next) => {
  const { sessionId } = req.params;
  if (!sessionId) {
    return res.status(400).json({ error: 'Не указан sessionId' });
  }

  try {
    const history = await getChatHistoryService({ sessionId });
    return res.status(200).json(history);
  } catch (error) {
    next(error);
  }
};

export const getRandomAiMovieController = async (req, res, next) => {
  try {
    const movie = await getRandomAiMovieService();
    return res.status(200).json(movie);
  } catch (error) {
    next(error);
  }
};
