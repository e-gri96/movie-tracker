import pool from '../db/database.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const getLogin = async (req, res) => {
    const {login, password} = req.body

    const sql = /* sql */ `
        select * from 
        users
        where login = $1
    `

    const values = [login]

    try {
        const {rows} = await pool.query(sql, values)

        if(rows.length == 0) {
            return res.status(401).json({ error: 'Необходимо зарегестрироваться' })
        } else {
            const user = rows[0]
            
            const loginSuccsess = await bcrypt.compare(password, user.password)
            if(loginSuccsess) {
                const token = jwt.sign(
                    { 
                        users_id: user.users_id,
                        login: user.login 
                    },  
                    process.env.JWT_SECRET,
                    { expiresIn: '7d' }
                );

                res.status(200).json({
                    token,
                    user: {
                        users_id: user.users_id,
                        login: user.login
                    }
                });
            } else {
                return res.status(401).json({ error: 'Неверный логин или пароль' })
            }
        }
    } catch(err) {
        console.log(err)
    }
}

export const saveLogin = async (req, res) => {
    const {login, password, secret_question, secret_answer} = req.body

    const saltPassword = await bcrypt.genSalt(10) 
    const hashPassword = await bcrypt.hash(password, saltPassword)

    const saltAnswer = await bcrypt.genSalt(10) 
    const hashAnswer = await bcrypt.hash(secret_answer, saltAnswer)

    const checkSql = `SELECT users_id FROM users WHERE login = $1`
    const checkResult = await pool.query(checkSql, [login])

    if (checkResult.rows.length > 0) {
        return res.status(400).json({ error: 'Пользователь уже существует' })
    }

    const sql = /* sql*/ `
        INSERT INTO users (login, password, secret_question, secret_answer)
        VALUES ($1, $2, $3, $4)
        RETURNING users_id, login
    `
    const values = [login, hashPassword, secret_question, hashAnswer]

    try {
        const {rows} = await pool.query(sql, values)
        const user = rows[0]

        const token = jwt.sign(
            { 
                users_id: user.users_id,
                login: user.login 
            },  
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            token,
            user: {
                users_id: user.users_id,
                login: user.login
            }
        });

    } catch(err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
}

export const resetPassword = async (req, res) => {
    const { login, password, secret_answer } = req.body

    let sql = /* sql*/ `
        select * from users
        where login = $1
    `

    let values = [login]

    try {
        const {rows} = await pool.query(sql, values)

        if(rows.length == 0) {
            return res.status(401).json({ error: 'Необходимо зарегестрироваться' })
        } else {
            const user = rows[0]

        const userSuccsess = await bcrypt.compare(secret_answer, user.secret_answer)

        if(userSuccsess) {
            const salt = await bcrypt.genSalt(10) 
            const newHashPassword = await bcrypt.hash(password, salt)

            sql = `
                UPDATE users
                set password = $1, updated_at = NOW()
                where users_id = $2
            `

            values = [newHashPassword, user.users_id]

            await pool.query(sql, values)

            const token = jwt.sign(
                { 
                    users_id: user.users_id,
                    login: user.login 
                },
                process.env.JWT_SECRET,
                { expiresIn: '7d' }
            );

            res.status(201).json({
                token,
                user: {
                    users_id: user.users_id,
                    login: user.login
                }
            });
        } else {
            return res.status(401).json({ error: 'Ответ неверный' })
        }
        } 

    } catch(err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
}

export const getSecretQuestion = async (req, res) => {
    const { login } = req.body;

    const sql = `SELECT secret_question FROM users WHERE login = $1`;
    const values = [login];

    try {
        const { rows } = await pool.query(sql, values);

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        res.json({ secret_question: rows[0].secret_question });
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
};