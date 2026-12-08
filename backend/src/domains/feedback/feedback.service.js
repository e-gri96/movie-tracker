import crypto from 'crypto';
import { Agent, fetch } from 'undici';

const MAX_API_BASE = (process.env.MAX_API_BASE || 'https://max.ru').replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 15000;

const maxDispatcher = new Agent({
    connect: { rejectUnauthorized: false },
});

const uploadImageToMax = async (file, botToken) => {
    const initRes = await fetch(`${MAX_API_BASE}/uploads?type=image`, {
        method: 'POST',
        headers: { Authorization: botToken },
        dispatcher: maxDispatcher,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!initRes.ok) {
        throw new Error(`MAX /uploads error: ${initRes.status}`);
    }

    const { url: uploadUrl } = await initRes.json();
    if (!uploadUrl) {
        throw new Error('MAX не вернул uploadUrl');
    }

    const boundary = `----MaxUploadBoundary${crypto.randomUUID()}`;
    const filename = (file.originalname || 'screenshot.png').replace(/["\r\n]/g, '');
    const contentType = file.mimetype || 'image/png';

    const headerPart = Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="data"; filename="${filename}"\r\n` +
        `Content-Type: ${contentType}\r\n\r\n`,
        'utf8',
    );
    const footerPart = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
    const bodyBuffer = Buffer.concat([headerPart, file.buffer, footerPart]);

    const uploadRes = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
            'Content-Length': String(bodyBuffer.length),
        },
        body: bodyBuffer,
        dispatcher: maxDispatcher,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const rawText = await uploadRes.text();
    if (!uploadRes.ok) {
        throw new Error(`MAX upload error (${uploadRes.status}): ${rawText}`);
    }

    let uploadData;
    try {
        uploadData = JSON.parse(rawText);
    } catch {
        throw new Error(`Некорректный ответ MAX при загрузке: ${rawText}`);
    }

    if (uploadData.error_code) {
        throw new Error(`MAX upload error: ${JSON.stringify(uploadData)}`);
    }

    return {
        type: 'image',
        payload: uploadData,
    };
};

export const sendFeedbackToMaxService = async ({
    type = 'bug',
    message,
    pageUrl = '',
    userLogin = 'Гость',
    files = [],
}) => {
    const botToken = process.env.MAX_BOT_TOKEN;
    const userId = process.env.MAX_FEEDBACK_USER_ID;

    if (!botToken || !userId) {
        throw new Error('Не настроен MAX_BOT_TOKEN или MAX_FEEDBACK_USER_ID');
    }

    const validFiles = Array.isArray(files) ? files.filter((f) => f?.buffer) : [];
    const attachments = await Promise.all(
        validFiles.map((file) => uploadImageToMax(file, botToken))
    );

    const typeLabel =
        type === 'feature' ? '💡 ПРЕДЛОЖЕНИЕ ПО ДОРАБОТКЕ' : '🐞 СООБЩЕНИЕ ОБ ОШИБКЕ';

    const text = [
        `**${typeLabel}**`,
        `👤 Пользователь: ${userLogin}`,
        pageUrl ? `🔗 Страница: ${pageUrl}` : null,
        '',
        String(message).trim(),
    ]
        .filter(Boolean)
        .join('\n');

    const msgRes = await fetch(
        `${MAX_API_BASE}/messages?user_id=${encodeURIComponent(userId)}`,
        {
            method: 'POST',
            headers: {
                Authorization: botToken,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                text,
                format: 'markdown',
                attachments,
            }),
            dispatcher: maxDispatcher,
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
    );

    if (!msgRes.ok) {
        const errBody = await msgRes.text();
        throw new Error(`MAX /messages error (${msgRes.status}): ${errBody}`);
    }

    return { ok: true };
};
