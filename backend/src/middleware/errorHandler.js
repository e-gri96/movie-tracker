export const notFoundHandler = (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
};

export const errorHandler = (err, req, res, next) => {
  console.error('Unhandled API error:', err);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Внутренняя ошибка сервера';

  res.status(statusCode).json({ error: message });
};
