import {
    getUserProfileService,
    upsertUserProfileService,
    updateSecuritySettingsService,
} from './profile.service.js';

export const getProfileController = async (req, res, next) => {
    try {
        const users_id = req.user?.users_id;
        if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

        const profile = await getUserProfileService(users_id);
        if (!profile) return res.status(404).json({ error: 'Профиль не найден' });

        return res.status(200).json(profile);
    } catch (error) {
        next(error);
    }
};

export const updateProfileController = async (req, res, next) => {
    try {
        const users_id = req.user?.users_id;
        if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

        const result = await upsertUserProfileService({ users_id, ...req.body });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

export const updateSecurityController = async (req, res, next) => {
    try {
        const users_id = req.user?.users_id;
        if (!users_id) return res.status(401).json({ error: 'Требуется авторизация' });

        const result = await updateSecuritySettingsService({ users_id, ...req.body });
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};
