import {
  loginUser,
  registerUser,
  resetUserPassword,
  getUserSecretQuestion,
} from './auth.service.js';

export const loginUserController = async (req, res, next) => {
  try {
    const result = await loginUser(req.body);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const registerUserController = async (req, res, next) => {
  try {
    const result = await registerUser(req.body);
    return res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

export const resetPasswordController = async (req, res, next) => {
  try {
    const result = await resetUserPassword(req.body);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getSecretQuestionController = async (req, res, next) => {
  try {
    const result = await getUserSecretQuestion(req.body);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
