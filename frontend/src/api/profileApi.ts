import { api } from './client';

export interface UserProfile {
    users_id: number;
    login: string;
    secret_question: string | null;
    display_name: string | null;
    bio: string | null;
    favorite_genre: string | null;
    avatar_url: string | null;
    updated_at?: string;
}

export const profileApi = {
    getProfile: () => api.get<UserProfile>('/profile'),
    updateProfile: (payload: {
        display_name?: string | null;
        bio?: string | null;
        favorite_genre?: string | null;
        avatar_url?: string | null;
    }) => api.put<UserProfile>('/profile', payload),
    updateSecurity: (payload: {
        current_password: string;
        new_password?: string;
        secret_question?: string;
        secret_answer?: string;
    }) => api.put<{ message: string }>('/profile/security', payload),
};
