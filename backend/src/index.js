import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pool, { waitForTunnel } from './db/database.js';
import authRoutes from './routes/auth.routes.js';
import chatRoutes from './routes/chat.routes.js';
import moviesRoutes from './routes/movies.routes.js';
import genresRoutes from './routes/genres.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import profileRouter from './routes/profile.routes.js';
import feedbackRoutes from './routes/feedback.routes.js'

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

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/movies', moviesRoutes);
app.use('/api', genresRoutes);
app.use('/api/profile', profileRouter);
app.use('/api', feedbackRoutes)

app.use(notFoundHandler);
app.use(errorHandler);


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