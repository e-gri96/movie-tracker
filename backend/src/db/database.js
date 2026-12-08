import { createTunnel } from 'tunnel-ssh';
import pg from 'pg';
import fs from 'fs';
import os from 'os';
import path from 'path';

const { Pool } = pg;

const isProd = process.env.NODE_ENV === 'production';
const LOCAL_TUNNEL_PORT = Number(process.env.DB_LOCAL_PORT) || 15432;

const pool = new Pool({
    host: isProd ? process.env.DB_INTERNAL_HOST : '127.0.0.1',
    port: isProd ? Number(process.env.DB_PORT || 5432) : LOCAL_TUNNEL_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

let tunnelServer = null;
let tunnelPromise = null;

const getSshPrivateKey = () => {
    if (process.env.SSH_PRIVATE_KEY) {
        return process.env.SSH_PRIVATE_KEY;
    }

    const defaultKeyPath = path.join(os.homedir(), '.ssh', 'id_ed25519');
    const keyPath = process.env.SSH_PRIVATE_KEY_PATH || defaultKeyPath;

    return fs.existsSync(keyPath) ? fs.readFileSync(keyPath) : undefined;
};

const initSshTunnel = async () => {
    if (isProd) {
        console.log('✅ Прямое подключение к PostgreSQL (Production)');
        return;
    }

    const serverOptions = { port: LOCAL_TUNNEL_PORT };
    const sshOptions = {
        host: process.env.SSH_HOST,
        port: Number(process.env.SSH_PORT) || 22,
        username: process.env.SSH_USER,
        privateKey: getSshPrivateKey(),
        password: process.env.SSH_PASSWORD,
    };

    const forwardOptions = {
        srcAddr: '127.0.0.1',
        srcPort: LOCAL_TUNNEL_PORT,
        dstAddr: process.env.DB_INTERNAL_HOST,
        dstPort: Number(process.env.DB_PORT) || 5432,
    };

    try {
        const [server] = await createTunnel({}, serverOptions, sshOptions, forwardOptions);
        tunnelServer = server;
        console.log(`🚀 SSH Туннель успешно поднят на 127.0.0.1:${LOCAL_TUNNEL_PORT}`);
    } catch (error) {
        console.error('❌ Ошибка SSH туннеля:', error.message);
        throw error;
    }
};

pool.on('error', (err) => {
    console.error('❌ Ошибка пула PostgreSQL:', err);
});

// Запускаем инициализацию и сохраняем промис (перехватываем ошибку, чтобы не ронять процесс до waitForTunnel)
tunnelPromise = initSshTunnel().catch((err) => {
    tunnelPromise = null;
    throw err;
});

export const waitForTunnel = () => {
    if (isProd) return Promise.resolve();
    if (!tunnelPromise) {
        tunnelPromise = initSshTunnel();
    }
    return tunnelPromise;
};

export const reconnectTunnel = async () => {
    if (tunnelServer) {
        await new Promise((resolve) => tunnelServer.close(resolve));
        tunnelServer = null;
    }
    tunnelPromise = initSshTunnel();
    return tunnelPromise;
};

export default pool;
