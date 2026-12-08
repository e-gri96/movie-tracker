import jwt from 'jsonwebtoken';

export const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Требуется авторизация' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return res.status(401).json({ error: 'Токен не передан' });
    }

    if (!process.env.JWT_SECRET) {
        console.error('❌ Критическая ошибка: не задан JWT_SECRET');
        return res.status(500).json({ error: 'Ошибка конфигурации сервера' });
    }

    try {
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: 'Недействительный или истёкший токен' });
    }
};
