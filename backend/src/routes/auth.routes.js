import express from 'express';
import { loginUserController, registerUserController, resetPasswordController, getSecretQuestionController } from '../domains/auth/auth.controller.js';

const router = express.Router();

router.post('/login', loginUserController);
router.post('/register', registerUserController);
router.post('/reset-password', resetPasswordController);
router.post('/get-secret-question', getSecretQuestionController);

export default router;
