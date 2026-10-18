import { createTunnel } from 'tunnel-ssh';
import pg from 'pg';
import fs from 'fs';
import dotenv from 'dotenv';

const { Pool } = pg;
dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const dbHost = isProd ? process.env.DB_INTERNAL_HOST : '127.0.0.1';
const dbPort = isProd ? 5432 : 15432;

// Создаём пул
const pool = new Pool({
    host: dbHost,
    port: dbPort,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
});

let tunnelReady = false;
let tunnelInstance = null;

// Функция создания туннеля (можно вызывать повторно)
const createSshTunnel = async () => {
    if (!isProd) {
        const tunnelOptions = {};
        const serverOptions = { port: 15432 };

        const sshOptions = {
            host: process.env.SSH_HOST,
            port: parseInt(process.env.SSH_PORT || '22'),
            username: process.env.SSH_USER,
        };

        const privateKeyPath = process.env.SSH_PRIVATE_KEY_PATH || 'C:\\Users\\WH-PC\\.ssh\\id_rsa_nopass';
        const sshPrivateKey = process.env.SSH_PRIVATE_KEY;

        if (sshPrivateKey) {
            sshOptions.privateKey = sshPrivateKey;
        } else if (fs.existsSync(privateKeyPath)) {
            sshOptions.privateKey = fs.readFileSync(privateKeyPath);
        }

        if (process.env.SSH_PASSWORD) {
            sshOptions.password = process.env.SSH_PASSWORD;
        }

        const forwardOptions = {
            srcAddr: '127.0.0.1',
            srcPort: 15432,
            dstAddr: process.env.DB_INTERNAL_HOST,
            dstPort: 5432
        };

        try {
            tunnelInstance = await createTunnel(tunnelOptions, serverOptions, sshOptions, forwardOptions);
            console.log('🚀 SSH Туннель успешно поднят на 127.0.0.1:15432');
            tunnelReady = true;
        } catch (error) {
            console.error('❌ Ошибка SSH туннеля:', error);
            tunnelReady = false;
            throw error;
        }
    } else {
        console.log('✅ Прямое подключение к PostgreSQL (Production)');
        tunnelReady = true;
    }
};

// Обработка ошибок пула
pool.on('error', (err) => {
    console.error('❌ Ошибка пула PostgreSQL:', err);
    tunnelReady = false;
});

// Создаём туннель при запуске
createSshTunnel();

export default pool;

export const waitForTunnel = () => {
    return new Promise((resolve, reject) => {
        if (tunnelReady || isProd) {
            resolve();
        } else {
            const checkInterval = setInterval(() => {
                if (tunnelReady) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
            
            // Таймаут 30 секунд
            setTimeout(() => {
                clearInterval(checkInterval);
                reject(new Error('Туннель не готов'));
            }, 30000);
        }
    });
};

// Функция переподключения (если нужно)
export const reconnectTunnel = async () => {
    tunnelReady = false;
    await createSshTunnel();
};