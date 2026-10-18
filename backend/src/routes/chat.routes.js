import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { chatWithLLMController, createChatSessionController, saveChatMessageController, getChatHistoryController } from '../domains/chat/chat.controller.js';

const router = express.Router();

router.use(authenticate);
router.post('/', chatWithLLMController);
router.post('/sessions', createChatSessionController);
router.post('/messages', saveChatMessageController);
router.get('/sessions/:sessionId/messages', getChatHistoryController);

export default router;
