const TMDB_IMAGE_BASE = process.env.TMDB_IMAGE_BASE || 'https://tmdb.org';

const TMDB_GENRE_MAP = {
    боевик: 28,
    приключения: 12,
    мультфильм: 16,
    комедия: 35,
    криминал: 80,
    документальный: 99,
    драма: 18,
    семейный: 10751,
    фэнтези: 14,
    фентези: 14,
    исторический: 36,
    история: 36,
    ужасы: 27,
    мистика: 27,
    музыка: 10402,
    детектив: 9648,
    мелодрама: 10749,
    фантастика: 878,
    триллер: 53,
    военный: 10752,
    вестерн: 37,
};

const REVERSE_TMDB_GENRES = {
    28: 'боевик',
    12: 'приключения',
    16: 'мультфильм',
    35: 'комедия',
    80: 'криминал',
    99: 'документальный',
    18: 'драма',
    10751: 'семейный',
    14: 'фэнтези',
    36: 'исторический',
    27: 'ужасы',
    10402: 'музыка',
    9648: 'детектив',
    10749: 'мелодрама',
    878: 'фантастика',
    53: 'триллер',
    10752: 'военный',
    37: 'вестерн',
};

const KP_GENRE_MAP = {
    триллер: 1,
    драма: 2,
    криминал: 3,
    мелодрама: 4,
    детектив: 5,
    фантастика: 6,
    приключения: 7,
    боевик: 11,
    фэнтези: 12,
    фентези: 12,
    комедия: 13,
    военный: 14,
    исторический: 15,
    история: 15,
    ужасы: 17,
    мистика: 17,
    мультфильм: 18,
    семейный: 19,
    документальный: 22,
};

const formatTmdbMovie = (m) => {
    const year = m.release_date ? Number(m.release_date.slice(0, 4)) : null;
    const genres = Array.isArray(m.genre_ids)
        ? m.genre_ids.map((id) => REVERSE_TMDB_GENRES[id]).filter(Boolean)
        : [];

    return {
        source: 'tmdb',
        title_ru: m.title || m.original_title,
        title: m.title || m.original_title,
        year,
        rating: m.vote_average ? Number(m.vote_average.toFixed(1)) : null,
        genres,
        overview: m.overview ? m.overview.slice(0, 200) : '',
        poster: m.poster_path ? `${TMDB_IMAGE_BASE}${m.poster_path}` : '',
        link: ['https://themoviedb.org', 'movie', m.id].join('/'),
    };
};

const formatKpMovie = (f) => {
    const kpId = f.kinopoiskId || f.filmId;
    const title = f.nameRu || f.nameEn || f.nameOriginal || '';
    const year = f.year ? Number(f.year) : null;
    const genres = Array.isArray(f.genres)
        ? f.genres.map((g) => String(g.genre || '').toLowerCase()).filter(Boolean)
        : [];

    return {
        source: 'kinopoisk',
        title_ru: title,
        title,
        year,
        rating: f.ratingKinopoisk || f.ratingImdb || (f.rating ? Number(f.rating) : null),
        genres,
        overview: f.description ? String(f.description).slice(0, 200) : '',
        poster: f.posterUrlPreview || f.posterUrl || '',
        link: kpId ? ['https://kinopoisk.ru', 'film', kpId, ''].join('/') : '',
    };
};

const safeFetchJson = async (url, options = {}, label = 'API') => {
    const res = await fetch(url, {
        ...options,
        headers: {
            Accept: 'application/json',
            ...(options.headers || {}),
        },
    });

    const text = await res.text();
    if (!res.ok) {
        console.error(`❌ ${label} HTTP ${res.status} (${url}):`, text.slice(0, 150));
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        console.error(`❌ ${label} вернул не JSON (${url}):`, text.slice(0, 150));
        return null;
    }
};

const fetchFromTmdb = async (userMessage, detectedGenres, { year, isFresh, quotedTitle }) => {
    const rawKey = (process.env.TMDB_API_KEY || '').trim();
    if (!rawKey) return [];

    const baseUrl = (process.env.TMDB_BASE_URL || 'https://themoviedb.org')
        .trim()
        .replace(/\/+$/, '');

    const genreIds = detectedGenres
        .map((g) => TMDB_GENRE_MAP[String(g).trim().toLowerCase()])
        .filter(Boolean);

    const params = new URLSearchParams({
        language: 'ru-RU',
        include_adult: 'false',
        page: '1',
    });

    const headers = {};
    if (rawKey.length > 40) {
        headers.Authorization = `Bearer ${rawKey}`;
    } else {
        params.set('api_key', rawKey);
    }

    let endpoint = '/discover/movie';

    if (quotedTitle) {
        endpoint = '/search/movie';
        params.set('query', quotedTitle);
    } else {
        if (genreIds.length > 0) {
            params.set('with_genres', genreIds.join(','));
        }

        if (year) {
            params.set('primary_release_year', String(year));
            params.set('sort_by', 'popularity.desc');
        } else if (isFresh) {
            const minFreshYear = new Date().getFullYear() - 1;
            params.set('primary_release_date.gte', `${minFreshYear}-01-01`);
            params.set('sort_by', 'popularity.desc');
        } else {
            params.set('sort_by', 'vote_average.desc');
            params.set('vote_count.gte', '300');
        }
    }

    const fullUrl = `${baseUrl}${endpoint}?${params.toString()}`;
    let data = await safeFetchJson(fullUrl, { headers }, 'TMDB');
    let results = Array.isArray(data?.results) ? data.results : [];

    if (results.length < 3 && genreIds.length > 1 && endpoint === '/discover/movie') {
        params.set('with_genres', genreIds.join('|'));
        const fallbackData = await safeFetchJson(`${baseUrl}${endpoint}?${params.toString()}`, { headers }, 'TMDB');
        if (Array.isArray(fallbackData?.results)) {
            results = fallbackData.results;
        }
    }

    return results.slice(0, 8).map(formatTmdbMovie);
};

const fetchFromKinopoisk = async (userMessage, detectedGenres, { year, isFresh, quotedTitle }) => {
    const apiKey = (process.env.KINOPOISK_API_KEY || '').trim();
    if (!apiKey) return [];

    const kpBase = (process.env.KP_BASE_URL || 'https://kinopoiskapiunofficial.tech')
        .trim()
        .replace(/\/+$/, '');

    const headers = {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
    };

    if (quotedTitle) {
        const searchUrl = `${kpBase}/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(quotedTitle)}&page=1`;
        const data = await safeFetchJson(searchUrl, { headers }, 'Kinopoisk');
        const films = Array.isArray(data?.films) ? data.films : [];
        return films.slice(0, 6).map(formatKpMovie).filter((m) => m.title);
    }

    const kpGenreIds = detectedGenres
        .map((g) => KP_GENRE_MAP[String(g).trim().toLowerCase()])
        .filter(Boolean);

    const params = new URLSearchParams({
        type: 'FILM',
        page: '1',
        order: isFresh ? 'NUM_VOTE' : 'RATING',
    });

    if (kpGenreIds.length > 0) {
        params.set('genres', String(kpGenreIds[0]));
    }

    if (year) {
        params.set('yearFrom', String(year));
        params.set('yearTo', String(year));
    } else if (isFresh) {
        const currentYear = new Date().getFullYear();
        params.set('yearFrom', String(currentYear - 1));
        params.set('yearTo', String(currentYear));
    } else {
        params.set('ratingFrom', '7');
    }

    const discoverUrl = `${kpBase}/v2.2/films?${params.toString()}`;
    const data = await safeFetchJson(discoverUrl, { headers }, 'Kinopoisk');
    const items = Array.isArray(data?.items) ? data.items : [];
    return items.slice(0, 8).map(formatKpMovie).filter((m) => m.title);
};

export const searchTmdbForPrompt = async (userMessage, detectedGenres = []) => {
    const text = String(userMessage || '').toLowerCase();

    const fullYearMatch = text.match(/\b(19\d{2}|20\d{2})\b/);
    const shortYearMatch = !fullYearMatch
        ? text.match(/(?:^|\s|в\s)['«"]?(2[0-9])(?:\s*-?(?:го|м|й|х|е)?\s*год|\b)/)
        : null;

    const parsedYear = fullYearMatch
        ? Number(fullYearMatch[1])
        : shortYearMatch
            ? 2000 + Number(shortYearMatch[1])
            : null;

    const isFresh = /(новинк|свеж|новы[ейх]|последн|сейчас идет|в прокате|2025|2026)/i.test(text) || parsedYear >= 2025;
    const quotedMatch = userMessage.match(/[«"“]([^»"”]{2,60})[»"”]/);

    const queryMeta = {
        year: parsedYear,
        isFresh,
        quotedTitle: quotedMatch ? quotedMatch[1] : null,
    };

    console.log('🔍 Параметры поиска кино-API:', {
        hasTmdbKey: Boolean(process.env.TMDB_API_KEY),
        hasKpKey: Boolean(process.env.KINOPOISK_API_KEY),
        queryMeta,
        detectedGenres,
    });

    const [tmdbRes, kpRes] = await Promise.allSettled([
        fetchFromTmdb(userMessage, detectedGenres, queryMeta),
        fetchFromKinopoisk(userMessage, detectedGenres, queryMeta),
    ]);

    if (tmdbRes.status === 'rejected') console.error('❌ TMDB rejected:', tmdbRes.reason);
    if (kpRes.status === 'rejected') console.error('❌ KP rejected:', kpRes.reason);

    const tmdbMovies = tmdbRes.status === 'fulfilled' ? tmdbRes.value : [];
    const kpMovies = kpRes.status === 'fulfilled' ? kpRes.value : [];

    console.log(`🎬 Результаты: TMDB=${tmdbMovies.length}, KP=${kpMovies.length}`);

    const seen = new Set();
    const merged = [];

    const maxLen = Math.max(kpMovies.length, tmdbMovies.length);
    for (let i = 0; i < maxLen; i++) {
        for (const candidate of [kpMovies[i], tmdbMovies[i]]) {
            if (!candidate || !candidate.title) continue;
            const key = `${candidate.title.toLowerCase().replace(/[^а-яёa-z0-9]/gi, '')}_${candidate.year || ''}`;
            if (seen.has(key)) continue;
            seen.add(key);
            merged.push(candidate);
        }
    }

    return merged.slice(0, 14);
};
