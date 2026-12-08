import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pool, { waitForTunnel } from './db/database.js';
import authRoutes from './routes/auth.routes.js';
import chatRoutes from './routes/chat.routes.js';
import moviesRoutes from './routes/movies.routes.js';
import genresRoutes from './routes/genres.routes.js';
import profileRouter from './routes/profile.routes.js';
import feedbackRoutes from './routes/feedback.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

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
app.use('/api', feedbackRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

// =============================================
// ЗАПУСК СЕРВЕРА ПОСЛЕ ГОТОВНОСТИ ТУННЕЛЯ И БД
// =============================================
const startServer = async () => {
    try {
        await waitForTunnel();
        await pool.query('SELECT 1');
        console.log('✅ База данных готова к работе');

        const server = app.listen(PORT, () => {
            console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
        });

        const shutdown = async () => {
            server.close(async () => {
                await pool.end().catch(() => { });
                process.exit(0);
            });
        };

        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
    } catch (error) {
        console.error('❌ Ошибка при запуске сервера:', error);
        process.exit(1);
    }
};

startServer();
