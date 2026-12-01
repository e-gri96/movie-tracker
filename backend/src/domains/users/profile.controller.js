// profile.controller.js
import {
    getUserProfileService,
    upsertUserProfileService,
    updateSecuritySettingsService,
} from './profile.service.js';

export const getProfileController = async (req, res) => {
    try {
        const users_id = req.user?.users_id;
        const profile = await getUserProfileService(users_id);
        return res.status(200).json(profile);
    } catch (err) {
        return res.status(500).json({ error: 'Ошибка загрузки профиля' });
    }
};

export const updateProfileController = async (req, res) => {
    try {
        const users_id = req.user?.users_id;
        const result = await upsertUserProfileService({ users_id, ...req.body });
        return res.status(200).json(result);
    } catch (err) {
        return res.status(500).json({ error: 'Ошибка сохранения профиля' });
    }
};

export const updateSecurityController = async (req, res) => {
    try {
        const users_id = req.user?.users_id;
        const result = await updateSecuritySettingsService({ users_id, ...req.body });
        return res.status(200).json(result);
    } catch (err) {
        return res.status(err.statusCode || 500).json({ error: err.message || 'Ошибка обновления настроек' });
    }
};
