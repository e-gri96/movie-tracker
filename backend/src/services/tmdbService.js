const TMDB_IMAGE_BASE = process.env.TMDB_IMAGE_BASE || 'https://image.tmdb.org/t/p/w500';
const KP_BASE_URL = (process.env.KP_BASE_URL || 'https://kinopoiskapiunofficial.tech/api').replace(/\/+$/, '');

const rawTmdbBase = (process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3').trim().replace(/\/+$/, '');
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
    биография: 8,
    вестерн: 10,
    боевик: 11,
    фэнтези: 12,
    фентези: 12,
    комедия: 13,
    военный: 14,
    исторический: 15,
    история: 15,
    музыка: 16,
    ужасы: 17,
    мистика: 17,
    мультфильм: 18,
    семейный: 19,
    мюзикл: 20,
    спорт: 21,
    документальный: 22,
    короткометражка: 23,
    аниме: 24,
    детский: 33,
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

const parseMediaFormat = (text) => ({
    isAnime: /аниме/i.test(text),
    isSeries: /сериал|дорама|многосерийн/i.test(text),
    isCartoon: /мультфильм|мультик|анимац/i.test(text),
});

const parseEraOrYear = (text) => {
    if (/2020-?е|двадцат/i.test(text)) return { yearFrom: 2020, yearTo: 2029 };
    if (/2010-?е|десят/i.test(text)) return { yearFrom: 2010, yearTo: 2019 };
    if (/2000-?е|нулев/i.test(text)) return { yearFrom: 2000, yearTo: 2009 };
    if (/(?:19)?90-?е|девяност/i.test(text)) return { yearFrom: 1990, yearTo: 1999 };
    if (/(?:19)?80-?е|восьмидесят/i.test(text)) return { yearFrom: 1980, yearTo: 1989 };

    const fullYear = text.match(/\b(19\d{2}|20\d{2})\b/);
    if (fullYear) {
        const y = Number(fullYear[1]);
        return { yearFrom: y, yearTo: y };
    }

    const shortYear = text.match(/(?:^|\s|в\s)['«"]?(2[0-9])(?:\s*-?(?:го|м|й|х|е)?\s*год|\b)/);
    if (shortYear) {
        const y = 2000 + Number(shortYear[1]);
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
        link: `https://www.themoviedb.org/movie/${m.id}`,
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
        link: kpId ? `https://www.kinopoisk.ru/film/${kpId}/` : '',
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

const buildTmdbAuth = (rawKey, params) => {
    const headers = {};
    if (rawKey.length > 40) {
        headers.Authorization = `Bearer ${rawKey}`;
    } else {
        params.set('api_key', rawKey);
    }
    return headers;
};

const fetchFromTmdb = async (genresList, { yearFrom, yearTo, country, mediaFormat, isFresh, quotedTitle }) => {
    const rawKey = (process.env.TMDB_API_KEY || '').trim();
    if (!rawKey) return [];

    const genreIds = genresList
        .map((g) => TMDB_GENRE_MAP[String(g).trim().toLowerCase()])
        .filter(Boolean);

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

    const headers = buildTmdbAuth(rawKey, params);
    let endpoint = `/discover/${mediaType}`;

    if (quotedTitle) {
        endpoint = `/search/${mediaType}`;
        params.set('query', quotedTitle);
    } else {
        if (genreIds.length > 0) {
            params.set('with_genres', genreIds.join(','));
        }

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

    let data = await safeFetchJson(`${TMDB_BASE_URL}${endpoint}?${params.toString()}`, { headers }, 'TMDB');
    let results = Array.isArray(data?.results) ? data.results : [];

    // Если по строгому пересечению жанров (И) нашлось мало фильмов — ослабляем условие до ИЛИ (|)
    if (results.length < 3 && genreIds.length > 1 && endpoint.startsWith('/discover/')) {
        params.set('with_genres', genreIds.join('|'));
        const fallbackData = await safeFetchJson(`${TMDB_BASE_URL}${endpoint}?${params.toString()}`, { headers }, 'TMDB');
        if (Array.isArray(fallbackData?.results)) {
            results = fallbackData.results;
        }
    }

    return results.slice(0, 8).map((item) => {
        const normalizedItem = isTv
            ? { ...item, title: item.name, original_title: item.original_name, release_date: item.first_air_date }
            : item;
        const formatted = formatTmdbMovie(normalizedItem);
        if (isTv) {
            formatted.link = `https://www.themoviedb.org/tv/${item.id}`;
        }
        return formatted;
    });
};

const fetchFromKinopoisk = async (genresList, { yearFrom, yearTo, country, mediaFormat, isFresh, quotedTitle }) => {
    const apiKey = (process.env.KINOPOISK_API_KEY || '').trim();
    if (!apiKey) return [];

    const headers = {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
    };

    if (quotedTitle) {
        const searchUrl = `${KP_BASE_URL}/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(quotedTitle)}&page=1`;
        const data = await safeFetchJson(searchUrl, { headers }, 'Kinopoisk');
        const films = Array.isArray(data?.films) ? data.films : [];
        return films.slice(0, 6).map(formatKpMovie).filter((m) => m.title);
    }

    const kpGenreIds = genresList
        .map((g) => KP_GENRE_MAP[String(g).trim().toLowerCase()])
        .filter(Boolean);

    if (mediaFormat.isAnime && !kpGenreIds.includes(24)) kpGenreIds.unshift(24);
    if (mediaFormat.isCartoon && !kpGenreIds.includes(18)) kpGenreIds.unshift(18);

    const params = new URLSearchParams({
        type: mediaFormat.isSeries ? 'TV_SERIES' : 'FILM',
        page: '1',
        order: isFresh ? 'NUM_VOTE' : 'RATING',
    });

    if (kpGenreIds.length > 0) {
        params.set('genres', String(kpGenreIds[0]));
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

    const data = await safeFetchJson(`${KP_BASE_URL}/v2.2/films?${params.toString()}`, { headers }, 'Kinopoisk');
    const items = Array.isArray(data?.items) ? data.items : [];
    const formatted = items.map(formatKpMovie).filter((m) => m.title);

    // Если выбрано несколько жанров — поднимаем вверх фильмы, где совпадает максимум жанров
    if (genresList.length > 1) {
        const requestedSet = new Set(genresList.map((g) => String(g).trim().toLowerCase()));
        formatted.sort((a, b) => {
            const matchesA = a.genres.filter((g) => requestedSet.has(g)).length;
            const matchesB = b.genres.filter((g) => requestedSet.has(g)).length;
            return matchesB - matchesA;
        });
    }

    return formatted.slice(0, 8);
};

const extractGenresFromText = (text) => {
    const lower = String(text || '').toLowerCase();
    const found = new Set();
    for (const key of Object.keys(TMDB_GENRE_MAP)) {
        if (lower.includes(key)) {
            found.add(key);
        }
    }
    return Array.from(found);
};

export const searchTmdbForPrompt = async (userMessage, detectedGenres = []) => {
    const text = String(userMessage || '').toLowerCase();

    const normalizedInputGenres = detectedGenres.map((g) => String(g).trim().toLowerCase()).filter(Boolean);
    const autoGenres = extractGenresFromText(text);
    const mergedGenres = Array.from(new Set([...normalizedInputGenres, ...autoGenres]));

    const { yearFrom, yearTo } = parseEraOrYear(text);
    const country = COUNTRY_MAP.find((c) => c.keywords.some((kw) => text.includes(kw))) || null;
    const isFresh =
        /(новинк|свеж|новы[ейх]|последн|сейчас идет|в прокате|2025|2026)/i.test(text) ||
        Boolean(yearFrom && yearFrom >= 2025);
    const quotedMatch = String(userMessage || '').match(/[«"“]([^»"”]{2,60})[»"”]/);

    const queryMeta = {
        yearFrom,
        yearTo,
        country,
        mediaFormat: parseMediaFormat(text),
        isFresh,
        quotedTitle: quotedMatch ? quotedMatch[1] : null,
    };

    const [tmdbRes, kpRes] = await Promise.allSettled([
        fetchFromTmdb(mergedGenres, queryMeta),
        fetchFromKinopoisk(mergedGenres, queryMeta),
    ]);

    if (tmdbRes.status === 'rejected') console.error('❌ TMDB rejected:', tmdbRes.reason);
    if (kpRes.status === 'rejected') console.error('❌ KP rejected:', kpRes.reason);

    const tmdbMovies = tmdbRes.status === 'fulfilled' ? tmdbRes.value : [];
    const kpMovies = kpRes.status === 'fulfilled' ? kpRes.value : [];

    const byKey = new Map();
    const makeKey = (m) => `${m.title.toLowerCase().replace(/[^а-яёa-z0-9]/gi, '')}_${m.year || ''}`;

    for (const kpMovie of kpMovies) {
        if (!kpMovie?.title) continue;
        byKey.set(makeKey(kpMovie), { ...kpMovie });
    }

    for (const tmdbMovie of tmdbMovies) {
        if (!tmdbMovie?.title) continue;
        const key = makeKey(tmdbMovie);
        const existing = byKey.get(key);

        if (existing) {
            if (!existing.poster && tmdbMovie.poster) existing.poster = tmdbMovie.poster;
            if (!existing.overview && tmdbMovie.overview) existing.overview = tmdbMovie.overview;
        } else {
            byKey.set(key, { ...tmdbMovie });
        }
    }

    return Array.from(byKey.values()).slice(0, 14);
};

const isKinopoiskPoster = (url) =>
    typeof url === 'string' && /kinopoisk|avatars\.mds\.yandex/i.test(url);

export const resolveBestPosterAndLink = async (title, year = null, currentPoster = '', currentLink = '') => {
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) {
        return { poster: currentPoster, link: currentLink };
    }

    if (isKinopoiskPoster(currentPoster)) {
        return { poster: currentPoster, link: currentLink };
    }

    let bestPoster = '';
    let bestLink = currentLink || '';

    const kpKey = (process.env.KINOPOISK_API_KEY || '').trim();
    if (kpKey) {
        const searchUrl = `${KP_BASE_URL}/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(cleanTitle)}&page=1`;
        const data = await safeFetchJson(
            searchUrl,
            { headers: { 'X-API-KEY': kpKey, 'Content-Type': 'application/json' } },
            'Kinopoisk Poster Lookup'
        );

        const films = Array.isArray(data?.films) ? data.films : [];
        const matched =
            (year ? films.find((f) => Number(f.year) === Number(year)) : null) ||
            films[0] ||
            null;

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

    if (bestPoster) return { poster: bestPoster, link: bestLink };
    if (currentPoster) return { poster: currentPoster, link: bestLink };

    const tmdbKey = (process.env.TMDB_API_KEY || '').trim();
    if (tmdbKey) {
        const params = new URLSearchParams({
            language: 'ru-RU',
            query: cleanTitle,
            page: '1',
        });
        if (year) params.set('year', String(year));

        const headers = buildTmdbAuth(tmdbKey, params);
        const data = await safeFetchJson(
            `${TMDB_BASE_URL}/search/movie?${params.toString()}`,
            { headers },
            'TMDB Poster Lookup'
        );

        const results = Array.isArray(data?.results) ? data.results : [];
        const matched = results.find((m) => m.poster_path) || results[0] || null;

        if (matched) {
            const formatted = formatTmdbMovie(matched);
            if (formatted.poster) bestPoster = formatted.poster;
            if (!bestLink && formatted.link) bestLink = formatted.link;
        }
    }

    return { poster: bestPoster, link: bestLink };
};
