export const notFoundHandler = (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || err.status || 500;

  if (statusCode >= 500) {
    console.error('Unhandled API error:', err);
  }

  const message = statusCode === 500 && process.env.NODE_ENV === 'production'
    ? 'Внутренняя ошибка сервера'
    : err.message || 'Внутренняя ошибка сервера';

  res.status(statusCode).json({ error: message });
};
