import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pool, { waitForTunnel } from './db/database.js';
import { authenticate } from './middleware/auth.js';
import { getLogin, saveLogin, resetPassword, getSecretQuestion } from './controllers/authorization.js';
import { getAllMovies, getMovies, addMovies, addRatings, updateStatus } from './controllers/movies.js';
import { chatWithLLM } from './controllers/chatController.js';
import { getGenres } from './controllers/genres.js';
import { createChatSession, saveChatMessage, getChatHistory } from './controllers/chatHistory.js'

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// =============================================
// РОУТЫ
// =============================================
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/auth/login', getLogin);
app.post('/api/auth/register', saveLogin);
app.post('/api/auth/reset-password', resetPassword);
app.post('/api/auth/get-secret-question', getSecretQuestion);

app.get('/api/movies/all', authenticate, getAllMovies);
app.get('/api/movies', authenticate, getMovies);
app.post('/api/movies', authenticate, addMovies);

app.post('/api/ratings', authenticate, addRatings);
app.put('/api/watch-history', authenticate, updateStatus);
app.post('/api/chat', authenticate, chatWithLLM);

app.get('/api/genres', authenticate, getGenres)

app.post('/api/chat/sessions', authenticate, createChatSession);
app.post('/api/chat/messages', authenticate, saveChatMessage);
app.get('/api/chat/sessions/:sessionId/messages', authenticate, getChatHistory);

// =============================================
// ЗАПУСК СЕРВЕРА ПОСЛЕ ГОТОВНОСТИ ТУННЕЛЯ
// =============================================
const startServer = async () => {
    try {
        // Ждём готовности SSH-туннеля
        await waitForTunnel();
        console.log('✅ База данных готова к работе');

        app.listen(PORT, () => {
            console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('❌ Ошибка при запуске сервера:', error);
        process.exit(1);
    }
};

startServer();