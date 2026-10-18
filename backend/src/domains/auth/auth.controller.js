import { loginUser, registerUser, resetUserPassword, getUserSecretQuestion } from './auth.service.js';

export const loginUserController = async (req, res) => {
  try {
    const result = await loginUser(req.body);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'Ошибка сервера' });
  }
};

export const registerUserController = async (req, res) => {
  try {
    const result = await registerUser(req.body);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'Ошибка сервера' });
  }
};

export const resetPasswordController = async (req, res) => {
  try {
    const result = await resetUserPassword(req.body);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'Ошибка сервера' });
  }
};

export const getSecretQuestionController = async (req, res) => {
  try {
    const result = await getUserSecretQuestion(req.body);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message || 'Ошибка сервера' });
  }
};
