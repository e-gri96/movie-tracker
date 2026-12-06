

const TMDB_IMAGE_BASE = process.env.TMDB_IMAGE_BASE || 'https://tmdb.org';
const KP_BASE_URL = process.env.KP_BASE_URL

const rawTmdbBase = (process.env.TMDB_BASE_URL || 'https://themoviedb.org').trim().replace(/\/+$/, '');
const TMDB_BASE_URL = /^https?:\/\//i.test(rawTmdbBase) ? rawTmdbBase : `https://${rawTmdbBase}`;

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

const COUNTRY_MAP = [
    { keywords: ['ссср', 'советск'], tmdb: 'SU', kp: 33 },
    { keywords: ['росси', 'русск', 'рф'], tmdb: 'RU', kp: 34 },
    { keywords: ['сша', 'америк', 'голливуд'], tmdb: 'US', kp: 1 },
    { keywords: ['коре'], tmdb: 'KR', kp: 49 },
    { keywords: ['япон'], tmdb: 'JP', kp: 16 },
    { keywords: ['франц'], tmdb: 'FR', kp: 3 },
    { keywords: ['британ', 'англи', 'великобритан'], tmdb: 'GB', kp: 5 },
    { keywords: ['испан'], tmdb: 'ES', kp: 15 },
    { keywords: ['итал'], tmdb: 'IT', kp: 14 },
    { keywords: ['герман', 'немец'], tmdb: 'DE', kp: 9 },
    { keywords: ['турц', 'турец'], tmdb: 'TR', kp: 44 },
    { keywords: ['инди', 'индийск', 'болливуд'], tmdb: 'IN', kp: 7 },
];

const parseMediaFormat = (text) => {
    const isAnime = /аниме/i.test(text);
    const isSeries = /сериал|дорама|многосерийн/i.test(text);
    const isCartoon = /мультфильм|мультик|анимац/i.test(text);
    return { isAnime, isSeries, isCartoon };
};

const parseEraOrYear = (text) => {
    // Проверяем десятилетия: "2020-е", "2010-е", "2000-е", "90-е", "80-е"
    if (/2020-?е|двадцат/i.test(text)) return { yearFrom: 2020, yearTo: 2029 };
    if (/2010-?е|десят/i.test(text)) return { yearFrom: 2010, yearTo: 2019 };
    if (/2000-?е|нулев/i.test(text)) return { yearFrom: 2000, yearTo: 2009 };
    if (/(?:19)?90-?е|девяност/i.test(text)) return { yearFrom: 1990, yearTo: 1999 };
    if (/(?:19)?80-?е|восьмидесят/i.test(text)) return { yearFrom: 1980, yearTo: 1989 };

    const fullYear = text.match(/\b(19\d{2}|20\d{2})\b/);
    if (fullYear) {
        const y = Number(fullYear);
        return { yearFrom: y, yearTo: y };
    }

    const shortYear = text.match(/(?:^|\s|в\s)['«"]?(2[0-9])(?:\s*-?(?:го|м|й|х|е)?\s*год|\b)/);
    if (shortYear) {
        const y = 2000 + Number(shortYear);
        return { yearFrom: y, yearTo: y };
    }

    return { yearFrom: null, yearTo: null };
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

const fetchFromTmdb = async (userMessage, detectedGenres, { yearFrom, yearTo, country, mediaFormat, isFresh, quotedTitle }) => {
    const rawKey = (process.env.TMDB_API_KEY || '').trim();
    if (!rawKey) return [];

    const baseUrl = TMDB_BASE_URL

    const genreIds = detectedGenres
        .map((g) => TMDB_GENRE_MAP[String(g).trim().toLowerCase()])
        .filter(Boolean);

    // Для аниме и мультфильмов добавляем жанр Animation (16) в TMDB
    if ((mediaFormat.isAnime || mediaFormat.isCartoon) && !genreIds.includes(16)) {
        genreIds.push(16);
    }

    const isTv = mediaFormat.isSeries;
    const mediaType = isTv ? 'tv' : 'movie';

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

    let endpoint = `/discover/${mediaType}`;

    if (quotedTitle) {
        endpoint = `/search/${mediaType}`;
        params.set('query', quotedTitle);
    } else {
        if (genreIds.length > 0) {
            params.set('with_genres', genreIds.join(','));
        }

        // Если выбрано аниме и страна не задана — по умолчанию ставим Японию
        const originCountry = country?.tmdb || (mediaFormat.isAnime ? 'JP' : null);
        if (originCountry) {
            params.set('with_origin_country', originCountry);
        }

        const dateField = isTv ? 'first_air_date' : 'primary_release_date';

        if (yearFrom && yearTo) {
            params.set(`${dateField}.gte`, `${yearFrom}-01-01`);
            params.set(`${dateField}.lte`, `${yearTo}-12-31`);
            params.set('sort_by', yearFrom >= 2025 ? 'popularity.desc' : 'vote_average.desc');
            if (yearFrom < 2025) params.set('vote_count.gte', '80');
        } else if (isFresh) {
            const minFreshYear = new Date().getFullYear() - 1;
            params.set(`${dateField}.gte`, `${minFreshYear}-01-01`);
            params.set('sort_by', 'popularity.desc');
        } else {
            params.set('sort_by', 'vote_average.desc');
            params.set('vote_count.gte', '200');
        }
    }

    const fullUrl = `${baseUrl}${endpoint}?${params.toString()}`;
    let data = await safeFetchJson(fullUrl, { headers }, 'TMDB');
    let results = Array.isArray(data?.results) ? data.results : [];

    if (results.length < 3 && genreIds.length > 1 && endpoint.startsWith('/discover/')) {
        params.set('with_genres', genreIds.join('|'));
        const fallbackData = await safeFetchJson(`${baseUrl}${endpoint}?${params.toString()}`, { headers }, 'TMDB');
        if (Array.isArray(fallbackData?.results)) {
            results = fallbackData.results;
        }
    }

    // Нормализуем поля для сериалов (у TV в TMDB вместо title и release_date приходят name и first_air_date)
    return results.slice(0, 8).map((item) => {
        const normalizedItem = isTv
            ? { ...item, title: item.name, original_title: item.original_name, release_date: item.first_air_date }
            : item;
        const formatted = formatTmdbMovie(normalizedItem);
        if (isTv) {
            formatted.link = `https://${['www', 'themoviedb', 'org'].join('.')}/tv/${item.id}`;
        }
        return formatted;
    });
};

const fetchFromKinopoisk = async (userMessage, detectedGenres, { yearFrom, yearTo, country, mediaFormat, isFresh, quotedTitle }) => {
    const apiKey = (process.env.KINOPOISK_API_KEY || '').trim();
    if (!apiKey) return [];

    const kpBase = KP_BASE_URL;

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

    // В Кинопоиске ID 24 — аниме, ID 18 — мультфильм
    if (mediaFormat.isAnime && !kpGenreIds.includes(24)) kpGenreIds.unshift(24);
    if (mediaFormat.isCartoon && !kpGenreIds.includes(18)) kpGenreIds.unshift(18);

    const kpType = mediaFormat.isSeries ? 'TV_SERIES' : 'FILM';

    const params = new URLSearchParams({
        type: kpType,
        page: '1',
        order: isFresh ? 'NUM_VOTE' : 'RATING',
    });

    if (kpGenreIds.length > 0) {
        params.set('genres', String(kpGenreIds));
    }

    const kpCountry = country?.kp || (mediaFormat.isAnime ? 16 : null);
    if (kpCountry) {
        params.set('countries', String(kpCountry));
    }

    if (yearFrom && yearTo) {
        params.set('yearFrom', String(yearFrom));
        params.set('yearTo', String(yearTo));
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

    const { yearFrom, yearTo } = parseEraOrYear(text);
    const country = COUNTRY_MAP.find((c) => c.keywords.some((kw) => text.includes(kw))) || null;
    const mediaFormat = parseMediaFormat(text);
    const isFresh =
        /(новинк|свеж|новы[ейх]|последн|сейчас идет|в прокате|2025|2026)/i.test(text) ||
        Boolean(yearFrom && yearFrom >= 2025);
    const quotedMatch = userMessage.match(/[«"“]([^»"”]{2,60})[»"”]/);

    const fullYearMatch = text.match(/\b(19\d{2}|20\d{2})\b/);
    const shortYearMatch = !fullYearMatch
        ? text.match(/(?:^|\s|в\s)['«"]?(2[0-9])(?:\s*-?(?:го|м|й|х|е)?\s*год|\b)/)
        : null;

    const parsedYear = fullYearMatch
        ? Number(fullYearMatch[1])
        : shortYearMatch
            ? 2000 + Number(shortYearMatch[1])
            : null;


    const queryMeta = {
        yearFrom,
        yearTo,
        country,
        mediaFormat: parseMediaFormat(text),
        isFresh,
        quotedTitle: quotedMatch ? quotedMatch : null,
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

    // Склеиваем оба списка: если фильм есть в обоих источниках, приоритет постера и ссылки — у Кинопоиска
    const byKey = new Map();
    const makeKey = (m) =>
        `${m.title.toLowerCase().replace(/[^а-яёa-z0-9]/gi, '')}_${m.year || ''}`;

    // 1. Сначала закладываем все фильмы из Кинопоиска
    for (const kpMovie of kpMovies) {
        if (!kpMovie || !kpMovie.title) continue;
        byKey.set(makeKey(kpMovie), { ...kpMovie });
    }

    // 2. Затем проходим по TMDB: если фильм уже есть из КП — дозаполняем только пустой постер/описание;
    // если фильма в КП не было — добавляем из TMDB
    for (const tmdbMovie of tmdbMovies) {
        if (!tmdbMovie || !tmdbMovie.title) continue;
        const key = makeKey(tmdbMovie);
        const existing = byKey.get(key);

        if (existing) {
            if (!existing.poster && tmdbMovie.poster) {
                existing.poster = tmdbMovie.poster;
            }
            if (!existing.overview && tmdbMovie.overview) {
                existing.overview = tmdbMovie.overview;
            }
        } else {
            byKey.set(key, { ...tmdbMovie });
        }
    }

    // Чередуем КП и ТМДБ при выдаче, чтобы в подборке были оба источника, но у всех совпадающих постеры уже с КП
    const merged = Array.from(byKey.values());
    return merged.slice(0, 14);

};

const isKinopoiskPoster = (url) =>
    typeof url === 'string' && /kinopoisk|avatars\.mds\.yandex/i.test(url);

/**
 * Находит лучший постер и ссылку для конкретного фильма:
 * 1) Сначала ищет на Кинопоиске
 * 2) Если на Кинопоиске нет постера — ищет в TMDB
 */
export const resolveBestPosterAndLink = async (title, year = null, currentPoster = '', currentLink = '') => {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) {
        return { poster: currentPoster, link: currentLink };
    }

    // Если уже есть валидный постер с Кинопоиска — ничего дополнительно запрашивать не нужно
    if (isKinopoiskPoster(currentPoster)) {
        return { poster: currentPoster, link: currentLink };
    }

    let bestPoster = '';
    let bestLink = currentLink || '';

    // 1. Пробуем найти на Кинопоиске
    const kpKey = (process.env.KINOPOISK_API_KEY || '').trim();
    if (kpKey) {
        const kpHost = KP_BASE_URL
        const searchUrl = `${kpHost}/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(cleanTitle)}&page=1`;
        const data = await safeFetchJson(
            searchUrl,
            { headers: { 'X-API-KEY': kpKey, 'Content-Type': 'application/json' } },
            'Kinopoisk Poster Lookup'
        );

        const films = Array.isArray(data?.films) ? data.films : [];
        const matched =
            (year ? films.find((f) => Number(f.year) === Number(year)) : null) ||
            films;

        if (matched) {
            const formatted = formatKpMovie(matched);
            if (formatted.poster && !formatted.poster.includes('no-poster')) {
                bestPoster = formatted.poster;
            }
            if (formatted.link) {
                bestLink = formatted.link;
            }
        }
    }

    // Если постер с Кинопоиска найден — сразу возвращаем его
    if (bestPoster) {
        return { poster: bestPoster, link: bestLink };
    }

    // Если уже был постер (например, из TMDB) — оставляем его
    if (currentPoster) {
        return { poster: currentPoster, link: bestLink };
    }

    // 2. Запасной вариант: ищем постер в TMDB
    const tmdbKey = (process.env.TMDB_API_KEY || '').trim();
    if (tmdbKey) {
        const tmdbHost = TMDB_BASE_URL
        const params = new URLSearchParams({
            language: 'ru-RU',
            query: cleanTitle,
            page: '1',
        });
        if (year) params.set('year', String(year));

        const headers = {};
        if (tmdbKey.length > 40) {
            headers.Authorization = `Bearer ${tmdbKey}`;
        } else {
            params.set('api_key', tmdbKey);
        }

        const data = await safeFetchJson(
            `https://${tmdbHost}/search/movie?${params.toString()}`,
            { headers },
            'TMDB Poster Lookup'
        );

        const results = Array.isArray(data?.results) ? data.results : [];
        const matched = results.find((m) => m.poster_path) || results;

        if (matched) {
            const formatted = formatTmdbMovie(matched);
            if (formatted.poster) bestPoster = formatted.poster;
            if (!bestLink && formatted.link) bestLink = formatted.link;
        }
    }

    return { poster: bestPoster, link: bestLink };
};

