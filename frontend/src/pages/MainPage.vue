<template>
    <div ref="mainPageRef" class="main-page" @mousemove="handleMouseMove" @scroll="handlePageScroll">
        <Transition name="projector-boot">
            <section v-if="!isIntroActive" class="cinema-center-stage">
                <!-- CANVAS: СВЕТОВОЙ КОНУС ПРОЕКТОРА, ОТБЛЕСК НА ПОЛУ ЗАЛА И ТОНКАЯ ПЫЛЬ -->
                <canvas ref="beamCanvasRef" class="projector-beam-canvas" width="1200" height="720" />

                <!-- ПАРЯЩИЕ ВОКРУГ ЭКРАНА КАПСУЛЫ-ПРИМЕРЫ (ТОЛЬКО ДЛЯ НЕАВТОРИЗОВАННЫХ ГОСТЕЙ) -->
                <div
                    v-if="!isAuthenticated"
                    class="floating-prompts-layer"
                    :style="{ transform: `translate3d(${tilt.y * -1.4}px, ${tilt.x * -1.4}px, 0)` }"
                >
                    <svg class="orbit-arcs-svg" viewBox="0 0 1440 900" preserveAspectRatio="none">
                        <ellipse
                            cx="720"
                            cy="390"
                            rx="540"
                            ry="290"
                            fill="none"
                            stroke="rgba(135, 185, 255, 0.1)"
                            stroke-width="1"
                            stroke-dasharray="4 10"
                        />
                        <ellipse
                            cx="720"
                            cy="390"
                            rx="630"
                            ry="345"
                            fill="none"
                            stroke="rgba(165, 115, 255, 0.08)"
                            stroke-width="1"
                            stroke-dasharray="2 14"
                        />
                    </svg>

                    <button
                        v-for="(chip, idx) in guestPromptChips"
                        :key="chip.text"
                        type="button"
                        class="floating-prompt-chip"
                        :class="[`chip-pos-${idx + 1}`, chip.depth ? `chip-depth-${chip.depth}` : '']"
                        @click="handleGuestPromptClick(chip.text)"
                    >
                        <span class="chip-spark" />
                        <span class="chip-text">«{{ chip.text }}»</span>
                    </button>
                </div>

                <!-- ============================================================
                     ЛЕВЫЙ HUD-МОДУЛЬ (АВТОРИЗОВАН): МИНИ-СФЕРА ИИ + ПОТОК РАЗМЫШЛЕНИЙ
                     ============================================================ -->
                <aside v-if="isAuthenticated" class="side-hud-panel side-hud-left">
                    <button type="button" class="ai-portal-card" @click="goToAiChat">
                        <div class="mini-orb-wrap">
                            <span class="mini-orb-halo" />
                            <span class="mini-orb-ring" />
                            <span class="mini-orb-core" />
                        </div>
                        <div class="ai-portal-meta">
                            <span class="ai-portal-eyebrow">NEURAL ASSISTANT</span>
                            <span class="ai-portal-title">Открыть AI-комнату</span>
                        </div>
                    </button>

                    <div class="ai-thought-stream">
                        <div class="thought-header">
                            <span class="thought-pulse-dot" />
                            <span>ПОТОК РАЗМЫШЛЕНИЙ ИИ</span>
                        </div>
                        <Transition name="thought-fade" mode="out-in">
                            <p :key="thoughtIndex" class="thought-text">
                                {{ currentAiThought }}
                            </p>
                        </Transition>
                    </div>

                    <!-- РЕКОМЕНДАЦИИ К ПРОСМОТРУ -->
                    <div v-if="recommendedMovies.length" class="left-recommend-stack">
                        <!-- Окошко с постером, комментарием и кнопкой добавления в личную библиотеку -->
                        <Transition name="thought-fade" mode="out-in">
                            <div
                                v-if="currentRecommendedMovie?.title"
                                :key="`rec-${currentRecommendedMovie.movies_id || currentRecommendedMovie.title}-${recommendedIndex}`"
                                class="right-preview-card is-left-recommend"
                            >
                                <div class="preview-card-top">
                                    <img
                                        v-if="currentRecommendedMovie.poster"
                                        :src="currentRecommendedMovie.poster"
                                        :alt="currentRecommendedMovie.title"
                                        class="preview-card-poster"
                                    />
                                    <div v-else class="preview-card-poster is-empty">🎬</div>

                                    <div class="preview-card-meta">
                                        <span class="preview-card-badge is-violet">СОВЕТУЮТ К ПРОСМОТРУ</span>
                                        <h3 class="preview-card-title">{{ currentRecommendedMovie.title }}</h3>
                                        <span class="preview-card-year">{{ currentRecommendedMovie.year || '—' }}</span>
                                    </div>
                                </div>

                                <p v-if="currentRecommendedMovie.recommend_comment" class="preview-card-comment">
                                    {{ currentRecommendedMovie.recommend_comment }}
                                </p>

                                <button
                                    type="button"
                                    class="recommend-add-btn"
                                    :disabled="isRecommendedMovieSaved || isSavingRecommended"
                                    @click="saveRecommendedToLibrary"
                                >
                                    {{
                                        isRecommendedMovieSaved
                                            ? '✓ В моей библиотеке'
                                            : isSavingRecommended
                                            ? 'Добавление...'
                                            : '+ В мою библиотеку'
                                    }}
                                </button>
                            </div>
                        </Transition>

                        <!-- Список рекомендованных фильмов -->
                        <div class="side-hud-right-box">
                            <div class="side-panel-header">
                                <span class="side-panel-eyebrow">COMMUNITY PICKS</span>
                                <h2 class="side-panel-title">Советуют посмотреть</h2>
                            </div>

                            <ul class="recent-movies-list">
                                <li
                                    v-for="(movie, idx) in recommendedMovies"
                                    :key="`rec-item-${movie.movies_id || movie.title}`"
                                    class="recent-movie-item"
                                    :class="{ 'is-selected': currentRecommendedMovie?.title === movie.title }"
                                    @click="selectRecommendedMovie(idx)"
                                >
                                    <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" class="recent-movie-thumb" />
                                    <div v-else class="recent-movie-thumb is-empty">🎬</div>

                                    <div class="recent-movie-meta">
                                        <span class="recent-movie-name">{{ movie.title }}</span>
                                        <span class="recent-movie-sub">
                                            {{ movie.year || '—' }}
                                            <template v-if="formatGenres(movie.genres)"> · {{ formatGenres(movie.genres) }}</template>
                                        </span>
                                    </div>
                                </li>
                            </ul>
                        </div>
                    </div>
                </aside>

                <!-- ============================================================
                     ЦЕНТР: ШАР ПРЕДСКАЗАНИЙ (АВТОРИЗОВАН) ИЛИ КИНОЭКРАН (ГОСТЬ)
                     ============================================================ -->
                <div
                    v-if="isAuthenticated"
                    class="central-oracle-stage"
                    :style="{
                        transform: `translateY(-115px) translate3d(${tilt.y * 0.8}px, ${tilt.x * 0.8}px, 0)`
                    }"
                >
                    <AiOracleBall @movie-picked="loadCatalog" />
                </div>

                <div
                    v-else
                    class="cinema-screen-wrapper"
                    :style="{
                        transform: `perspective(1400px) translateY(-68px) scale(0.86) rotateX(${2.5 + tilt.x}deg) rotateY(${tilt.y}deg)`
                    }"
                >
                    <Transition name="holo-slide" mode="out-in">
                        <div :key="`guest-${guestSlideIndex}`" class="cinema-canvas-frame is-welcome">
                            <div class="screen-vignette" />
                            <div class="screen-scanline" />

                            <div class="screen-hud-top">
                                <span class="hud-rec">
                                    <span class="hud-rec-dot" />
                                    <span>PROJECTION // 24 FPS</span>
                                </span>
                                <span class="hud-timecode">{{ timecode }}</span>
                            </div>

                            <div class="welcome-content">
                                <span class="screen-kicker">{{ currentGuestSlide.kicker }}</span>
                                <h1 class="welcome-title">{{ currentGuestSlide.title }}</h1>
                                <p class="welcome-subtitle">
                                    {{ currentGuestSlide.subtitle }}
                                </p>
                                <div class="screen-actions">
                                    <button type="button" class="screen-btn-primary" @click="goToAiChat">
                                        Войти в терминал
                                    </button>
                                </div>
                            </div>

                            <div class="screen-hud-bottom">
                                <span>TMDB · KINOPOISK · NEURAL CORE</span>
                                <span>0{{ guestSlideIndex + 1 }} / 0{{ guestSlides.length }}</span>
                            </div>
                        </div>
                    </Transition>

                    <div v-if="guestSlides.length > 1" class="holo-controls">
                        <button type="button" class="holo-nav-btn" aria-label="Предыдущий" @click="prevSlide">‹</button>
                        <div class="holo-dots">
                            <button
                                v-for="(_, idx) in guestSlides"
                                :key="idx"
                                type="button"
                                class="holo-dot"
                                :class="{ 'is-active': idx === guestSlideIndex }"
                                @click="goToSlide(idx)"
                            />
                        </div>
                        <button type="button" class="holo-nav-btn" aria-label="Следующий" @click="nextSlide">›</button>
                    </div>
                </div>

                <!-- ПРАВЫЙ HUD-МОДУЛЬ: ПРЕВЬЮ ВЫБРАННОГО ФИЛЬМА + СПИСОК НОВОГО -->
                <aside v-if="isAuthenticated && recentLibraryMovies.length" class="side-hud-panel side-hud-right">
                    <Transition name="thought-fade" mode="out-in">
                        <div
                            v-if="currentMovie?.title"
                            :key="`${currentMovie.movies_id || currentMovie.title}-${currentIndex}`"
                            class="right-preview-card"
                        >
                            <div class="preview-card-top">
                                <img
                                    v-if="currentMovie.poster"
                                    :src="currentMovie.poster"
                                    :alt="currentMovie.title"
                                    class="preview-card-poster"
                                />
                                <div v-else class="preview-card-poster is-empty">🎬</div>

                                <div class="preview-card-meta">
                                    <span class="preview-card-badge">В ФОКУСЕ</span>
                                    <h3 class="preview-card-title">{{ currentMovie.title }}</h3>
                                    <span class="preview-card-year">{{ currentMovie.year || '—' }}</span>
                                </div>
                            </div>

                            <p v-if="currentMovie.comment" class="preview-card-comment">
                                {{ currentMovie.comment }}
                            </p>
                        </div>
                    </Transition>

                    <div class="side-hud-right-box">
                        <div class="side-panel-header">
                            <span class="side-panel-eyebrow">ARCHIVE FEED</span>
                            <h2 class="side-panel-title">Новое в библиотеке</h2>
                        </div>

                        <ul class="recent-movies-list">
                            <li
                                v-for="movie in recentLibraryMovies"
                                :key="`${movie.title}-${movie.year}`"
                                class="recent-movie-item"
                                :class="{ 'is-selected': currentMovie.title === movie.title }"
                                @click="projectMovieOnScreen(movie)"
                            >
                                <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" class="recent-movie-thumb" />

                                <div v-else class="recent-movie-thumb is-empty">🎬</div>

                                <div class="recent-movie-meta">
                                    <span class="recent-movie-name">{{ movie.title }}</span>
                                    <span class="recent-movie-sub">
                                        {{ movie.year || '—' }}
                                        <template v-if="formatGenres(movie.genres)"> · {{ formatGenres(movie.genres) }}</template>
                                    </span>
                                </div>
                            </li>
                        </ul>
                    </div>
                </aside>


                <!-- НИЖНЯЯ ПОЛОСА ТЕЛЕМЕТРИИ КИНОЗАЛА -->
                <div class="hall-telemetry-bar">
                    <template v-if="isAuthenticated">
                        <div class="telemetry-item">
                            <span class="telemetry-value">{{ moviesList.length }}</span>
                            <span class="telemetry-label">В общей базе</span>
                        </div>
                        <span class="telemetry-divider" />
                        <div class="telemetry-item">
                            <span class="telemetry-value">{{ userStats.planned }} / {{ userStats.watched }}</span>
                            <span class="telemetry-label">В планах · Просмотрено</span>
                        </div>
                        <span class="telemetry-divider" />
                        <div class="telemetry-item">
                            <span class="telemetry-value">{{ userStats.topGenre }}</span>
                            <span class="telemetry-label">Топ-жанр кинотеки</span>
                        </div>
                    </template>

                    <template v-else>
                        <div class="telemetry-item">
                            <span class="telemetry-value">TMDB + КП</span>
                            <span class="telemetry-label">Двойной поиск</span>
                        </div>
                        <span class="telemetry-divider" />
                        <div class="telemetry-item">
                            <span class="telemetry-value">AI CORE</span>
                            <span class="telemetry-label">Подбор по настроению</span>
                        </div>
                        <span class="telemetry-divider" />
                        <div class="telemetry-item">
                            <span class="telemetry-value">3D CLOUD</span>
                            <span class="telemetry-label">Гравитация жанров</span>
                        </div>
                    </template>
                </div>

            </section>
        </Transition>

            <!-- ============================================================
             НИЖНЯЯ СЕКЦИЯ (ПРИ СКРОЛЛЕ): ПЕРСОНАЛЬНАЯ ПОДБОРКА ПО ВКУСАМ
             ============================================================ -->
            <section
            v-if="!isIntroActive && isAuthenticated"
            ref="personalPicksSectionRef"
            class="personal-picks-section"
            >
                <div class="personal-picks-container">
                    <header class="personal-picks-header">
                        <div>
                            <span class="picks-eyebrow">NEURAL TASTE VECTOR // FOR YOU</span>
                            <h2 class="picks-title">Подобрано специально для вас</h2>
                            <p class="picks-subtitle">
                                Анализ ваших оценок, жанров и сюжетов библиотеки · Просмотренные фильмы автоматически сменяются новыми
                            </p>
                        </div>
                    </header>

                                    <!-- Скелетоны на весь блок показываем ТОЛЬКО при самой первой загрузке, когда карточек ещё нет -->
                <div v-if="loadingPersonalPicks && !personalPicks.length" class="picks-loading-grid">
                    <div v-for="n in 20" :key="n" class="pick-skeleton-card" />
                </div>

                <div v-else-if="personalPicks.length" class="personal-picks-grid">
                    <article
                        v-for="pick in personalPicks"
                        :key="pick.pick_id || pick.movies_id"
                        class="personal-pick-card"
                        :class="{ 'is-replacing': dismissingPickIds.includes(pick.movies_id) }"
                    >
                        <div v-if="dismissingPickIds.includes(pick.movies_id)" class="pick-replacing-overlay">
                            <span class="pick-replacing-spinner" />
                            <span class="pick-replacing-text">Подбираем замену...</span>
                        </div>

                        <div class="pick-poster-wrap">
                            <img
                                v-if="pick.poster"
                                :src="pick.poster"
                                :alt="pick.title"
                                class="pick-poster"
                            />
                            <div v-else class="pick-poster is-empty">🎬</div>

                            <button
                                type="button"
                                class="pick-dismiss-btn"
                                title="Не интересно — заменить фильм"
                                :disabled="dismissingPickIds.includes(pick.movies_id)"
                                @click="handleDismissPick(pick.movies_id)"
                            >
                                ✕
                            </button>

                            <span v-if="pick.year" class="pick-year-badge">{{ pick.year }}</span>
                        </div>

                        <div class="pick-body">
                            <h3 class="pick-title">{{ pick.title }}</h3>

                            <div v-if="pick.genres?.length" class="pick-genres">
                                <span v-for="g in pick.genres.slice(0, 3)" :key="g" class="pick-genre-tag">
                                    {{ g }}
                                </span>
                            </div>

                            <p v-if="pick.reason" class="pick-reason">
                                ✦ {{ pick.reason }}
                            </p>

                            <div class="pick-actions">
                                <button
                                    type="button"
                                    class="pick-add-btn"
                                    :disabled="
                                        isPickInLibrary(pick.title) ||
                                        savingPickId === pick.movies_id ||
                                        dismissingPickIds.includes(pick.movies_id)
                                    "
                                    @click="handleAddPickToLibrary(pick)"
                                >
                                    {{
                                        isPickInLibrary(pick.title)
                                            ? '✓ В библиотеке'
                                            : savingPickId === pick.movies_id
                                            ? 'Добавление...'
                                            : '+ В библиотеку'
                                    }}
                                </button>

                                <a
                                    v-if="pick.link"
                                    :href="pick.link"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="pick-link-btn"
                                    title="Открыть на кинопортале"
                                >
                                    ↗
                                </a>
                            </div>
                        </div>
                    </article>

                    <!-- Одиночные слоты дозагрузки (например, когда 1-2 фильма отметили просмотренными) -->
                    <div
                        v-for="n in missingPicksCount"
                        :key="`pending-slot-${n}`"
                        class="pick-skeleton-card is-slot-refill"
                    >
                        <span class="pick-replacing-spinner" />
                        <span class="pick-replacing-text">Обновляем слот...</span>
                    </div>
                </div>


                </div>
            </section>

            <!-- АНИМИРОВАННЫЙ ИНДИКАТОР СКРОЛЛА ВНИЗ (СПРАВА) -->
            <button
                v-if="!isIntroActive && isAuthenticated"
                type="button"
                class="scroll-down-hint"
                :class="{ 'is-up-mode': isScrolledDown }"
                :aria-label="isScrolledDown ? 'Вернуться наверх' : 'Перейти к персональной подборке'"
                @click="handleScrollButtonClick"
            >
                <span class="scroll-down-glow" />
                <span class="scroll-down-label">{{ isScrolledDown ? 'НАВЕРХ' : 'ДЛЯ ВАС' }}</span>
                <div class="scroll-chevrons-stack">
                    <svg class="scroll-chevron chev-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                    </svg>
                    <svg class="scroll-chevron chev-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                    </svg>
                </div>
            </button>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
    moviesApi,
    type CatalogMovie,
    type PersonalPickMovie,
    type RecommendedMovie,
    type UserMovie,
} from '@/api/moviesApi';
import { useAuth } from '@/composables/useAuth';
import { useIntroState } from '@/composables/useIntroState';
import AiOracleBall from '@/components/AiOracleBall.vue';

const router = useRouter();
const { isAuthenticated, user } = useAuth();
const { isIntroActive, requestAuthModal } = useIntroState();

const beamCanvasRef = ref<HTMLCanvasElement | null>(null);
let beamRafId: number | null = null;
let slideTimer: number | null = null;
let timecodeTimer: number | null = null;
let thoughtTimer: number | null = null;

const personalPicksSectionRef = ref<HTMLElement | null>(null);

const isScrolledDown = ref(false);

const handlePageScroll = (event?: Event) => {
    const target = event?.target as HTMLElement | null;
    const containerScroll = target && typeof target.scrollTop === 'number' ? target.scrollTop : 0;
    const windowScroll = window.scrollY || document.documentElement.scrollTop || 0;
    isScrolledDown.value = Math.max(containerScroll, windowScroll) > 120;
};

const mainPageRef = ref<HTMLElement | null>(null);

const handleScrollButtonClick = () => {
    if (isScrolledDown.value) {
        // Возврат в самый верх (поддерживаем скролл и контейнера, и окна)
        mainPageRef.value?.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
        personalPicksSectionRef.value?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
        });
    }
};


const tilt = ref({ x: 0, y: 0 });
const currentIndex = ref(0);
const guestSlideIndex = ref(0);
const thoughtIndex = ref(0);

const moviesList = ref<CatalogMovie[]>([]);
const userPersonalMovies = ref<UserMovie[]>([]);

const recommendedMovies = ref<RecommendedMovie[]>([]);
const recommendedIndex = ref(0);
const isSavingRecommended = ref(false);
const recentlySavedTitles = ref<string[]>([]);

const personalPicks = ref<PersonalPickMovie[]>([]);
const loadingPersonalPicks = ref(false);
const savingPickId = ref<string | null>(null);
const dismissingPickIds = ref<string[]>([]);

const getPicksCacheKey = () =>
    user.value?.users_id ? `movie-tracker-personal-picks-${user.value.users_id}` : '';


const currentRecommendedMovie = computed<RecommendedMovie | null>(
    () => recommendedMovies.value[recommendedIndex.value] ?? recommendedMovies.value[0] ?? null
);

// Живой таймкод кинопроекции (24 кадра в секунду)
const frameCounter = ref(0);
const timecode = computed(() => {
    const totalFrames = frameCounter.value;
    const frames = totalFrames % 24;
    const totalSeconds = Math.floor(totalFrames / 24);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const hours = Math.floor(totalSeconds / 3600);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(frames)}`;
});

const guestSlides = [
    {
        kicker: 'CINEMA TERMINAL // SYSTEM ONLINE',
        title: 'КИНО-ТЕРМИНАЛ',
        subtitle: 'Интеллектуальный поиск фильмов, персональная коллекция и аналитика в едином пространстве',
    },
    {
        kicker: 'NEURAL DISCOVERY // TMDB + KINOPOISK',
        title: 'УМНЫЙ AI-АССИСТЕНТ',
        subtitle: 'Опишите настроение, страну или эпоху — нейросеть подберёт реальные фильмы с постерами и оценками',
    },
    {
        kicker: 'QUANTUM INTERFACE // INTERACTIVE CLOUD',
        title: 'ГРАВИТАЦИЯ ЖАНРОВ',
        subtitle: 'Соединяйте жанры, страны и десятилетия в единое созвездие и отправляйте в ядро ассистента',
    },
];

const guestPromptChips = [
    { text: 'Корейский триллер 2020-х', depth: 'near' },
    { text: 'Аниме 90-х с высоким рейтингом', depth: 'near' },
    { text: 'Новинки фантастики 2026', depth: 'near' },
    { text: 'Французская драма на вечер', depth: 'far' },
    { text: 'Детективный сериал с интригой', depth: 'far' },
    { text: 'Культовое кино США 2000-х', depth: 'far' },
    { text: 'Лёгкая комедия для компании', depth: 'mid' },
];

// Статистика пользователя на основе его библиотеки и общей базы
const userStats = computed(() => {
    const planned = userPersonalMovies.value.filter(
        (m) => String(m.status || 'planned').toLowerCase() === 'planned'
    ).length;
    const watched = userPersonalMovies.value.filter(
        (m) => String(m.status || '').toLowerCase() === 'watched'
    ).length;

    const genreCounts = new Map<string, number>();
    const sourceList = userPersonalMovies.value.length ? userPersonalMovies.value : moviesList.value;
    sourceList.forEach((m) => {
        (m.genres || []).forEach((g) => {
            const name = String(g).trim();
            if (name) genreCounts.set(name, (genreCounts.get(name) || 0) + 1);
        });
    });

    let topGenre = 'Фантастика';
    let maxCount = 0;
    genreCounts.forEach((count, name) => {
        if (count > maxCount) {
            maxCount = count;
            topGenre = name;
        }
    });

    return {
        planned,
        watched,
        topGenre: topGenre.toUpperCase(),
    };
});

// Живой поток размышлений нейросети
const aiThoughts = computed(() => [
    `Анализирую каталог: в общей базе доступно ${moviesList.value.length || 'несколько десятков'} фильмов с постерами TMDB и Кинопоиска...`,
    userStats.value.planned > 0
        ? `В вашем списке ожидания сейчас ${userStats.value.planned} фильм(ов). Готов подобрать похожие на вечер.`
        : 'Ваш список ожидания свободен — нажмите на шар в центре, чтобы нейросеть выбрала неожиданный фильм.',
    `Доминирующий вектор вкуса в системе: «${userStats.value.topGenre}». Попробуйте скрестить его с новой страной в AI-комнате.`,
    'Нейросеть синхронизирована с актуальными релизами 2025–2026 годов и классикой мирового кино.',
]);

const currentAiThought = computed(
    () => aiThoughts.value[thoughtIndex.value % aiThoughts.value.length] || aiThoughts.value[0]!
);

// Последние 5 добавленных фильмов для правой панели
const recentLibraryMovies = computed(() => moviesList.value.slice(0, 5));

const currentGuestSlide = computed(() => guestSlides[guestSlideIndex.value] ?? guestSlides[0]!);

// Текущий фильм в фокусе (из последних 5 в правой карточке)
const currentMovie = computed(
    () => recentLibraryMovies.value[currentIndex.value] || recentLibraryMovies.value[0] || ({} as CatalogMovie)
);

const isRecommendedMovieSaved = computed(() => {
    const title = String(currentRecommendedMovie.value?.title || '').trim().toLowerCase();
    if (!title) return false;
    return (
        recentlySavedTitles.value.includes(title) ||
        userPersonalMovies.value.some((m) => String(m.title || '').trim().toLowerCase() === title)
    );
});

const selectRecommendedMovie = (idx: number) => {
    recommendedIndex.value = idx;
    resetAutoPlay();
};

const saveRecommendedToLibrary = async () => {
    const movie = currentRecommendedMovie.value;
    if (!user.value?.users_id || !movie?.movies_id || isRecommendedMovieSaved.value) return;

    isSavingRecommended.value = true;
    try {
        await moviesApi.addToWatchHistory({
            movies_id: String(movie.movies_id),
            users_id: user.value.users_id,
            status: 'planned',
        });
        recentlySavedTitles.value.push(String(movie.title || '').trim().toLowerCase());
        const updatedUserMovies = await moviesApi.getUserMovies();
        if (Array.isArray(updatedUserMovies)) {
            userPersonalMovies.value = updatedUserMovies;
        }
    } finally {
        isSavingRecommended.value = false;
    }
};

const resetAutoPlay = () => {
    if (slideTimer) window.clearInterval(slideTimer);
    slideTimer = window.setInterval(() => {
        if (!isAuthenticated.value) {
            guestSlideIndex.value = (guestSlideIndex.value + 1) % guestSlides.length;
        } else {
            if (recentLibraryMovies.value.length > 1) {
                currentIndex.value = (currentIndex.value + 1) % recentLibraryMovies.value.length;
            }
            if (recommendedMovies.value.length > 1) {
                recommendedIndex.value = (recommendedIndex.value + 1) % recommendedMovies.value.length;
            }
        }
    }, 6500);
};


const loadCatalog = async () => {
    if (!isAuthenticated.value) {
        moviesList.value = [];
        userPersonalMovies.value = [];
        recommendedMovies.value = [];
        currentIndex.value = 0;
        recommendedIndex.value = 0;
        return;
    }

    try {
        const [allRes, userRes, recRes] = await Promise.allSettled([
            moviesApi.getAllMovies(),
            moviesApi.getUserMovies(),
            moviesApi.getRecommendedMovies(),
        ]);

        if (allRes.status === 'fulfilled' && Array.isArray(allRes.value) && allRes.value.length > 0) {
            moviesList.value = [...allRes.value];
            currentIndex.value = 0;
        } else {
            moviesList.value = [];
        }

        if (userRes.status === 'fulfilled' && Array.isArray(userRes.value)) {
            userPersonalMovies.value = userRes.value;
        }

        if (recRes.status === 'fulfilled' && Array.isArray(recRes.value)) {
            recommendedMovies.value = recRes.value.slice(0, 5);
            recommendedIndex.value = 0;
        } else {
            recommendedMovies.value = [];
        }
    } catch {
        moviesList.value = [];
        recommendedMovies.value = [];
    }
};

// Переключение фильма в правой карточке (по клику или таймеру)
const projectMovieOnScreen = (movie: CatalogMovie) => {
    const idx = recentLibraryMovies.value.findIndex((m) => m.title === movie.title && m.year === movie.year);
    if (idx !== -1) {
        currentIndex.value = idx;
    }
    resetAutoPlay();
};

// Навигация слайдов для гостя
const nextSlide = () => {
    guestSlideIndex.value = (guestSlideIndex.value + 1) % guestSlides.length;
    resetAutoPlay();
};

const prevSlide = () => {
    guestSlideIndex.value = (guestSlideIndex.value - 1 + guestSlides.length) % guestSlides.length;
    resetAutoPlay();
};

const goToSlide = (idx: number) => {
    guestSlideIndex.value = idx;
    resetAutoPlay();
};

const goToAiChat = () => {
    if (!isAuthenticated.value) {
        requestAuthModal({ path: '/ai-chat' });
        return;
    }
    router.push('/ai-chat');
};

const handleGuestPromptClick = (promptText: string) => {
    if (!isAuthenticated.value) {
        requestAuthModal({ path: '/ai-chat', prompt: promptText });
        return;
    }
    router.push({
        path: '/ai-chat',
        query: { prompt: promptText },
    });
};

const handleMouseMove = (event: MouseEvent) => {
    const dx = event.clientX / window.innerWidth - 0.5;
    const dy = event.clientY / window.innerHeight - 0.5;
    tilt.value = {
        x: -dy * 4.5,
        y: dx * 6.5,
    };
};

// ============================================================
// CANVAS: ПЕРСПЕКТИВНЫЙ ЛУЧ ПРОЕКТОРА + ОТБЛЕСК НА ПОЛУ + МЕЛКАЯ ПЫЛЬ
// ============================================================
const startBeamAnimation = () => {
    if (beamRafId) {
        cancelAnimationFrame(beamRafId);
        beamRafId = null;
    }
    const canvas = beamCanvasRef.value;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2 - 68;

    const motes = Array.from({ length: 65 }, () => ({
        x: cx + (Math.random() - 0.5) * 680,
        y: cy + (Math.random() - 0.5) * 340,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.07 - Math.random() * 0.16,
        size: 0.55 + Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2,
        speed: 0.018 + Math.random() * 0.025,
        isViolet: Math.random() > 0.45,
    }));

    let t = 0;
    const renderAtmosphere = () => {
        t += 0.012;
        ctx.clearRect(0, 0, w, h);

        const flicker = 0.95 + Math.sin(t * 3.6) * 0.03 + Math.cos(t * 7.1) * 0.02;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        ctx.save();
        ctx.filter = 'blur(18px)';
        const coneGrad = ctx.createLinearGradient(cx, h, cx, cy);
        coneGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        coneGrad.addColorStop(0.55, `rgba(125, 165, 255, ${0.045 * flicker})`);
        coneGrad.addColorStop(0.88, `rgba(175, 225, 255, ${0.1 * flicker})`);
        coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.moveTo(cx - 540, h);
        ctx.lineTo(cx - 290, cy);
        ctx.lineTo(cx + 290, cy);
        ctx.lineTo(cx + 540, h);
        ctx.closePath();
        ctx.fillStyle = coneGrad;
        ctx.fill();
        ctx.restore();

        const screenGlow = ctx.createRadialGradient(cx, cy, 80, cx, cy, 290);
        screenGlow.addColorStop(0, `rgba(210, 240, 255, ${0.22 * flicker})`);
        screenGlow.addColorStop(0.4, `rgba(115, 175, 255, ${0.1 * flicker})`);
        screenGlow.addColorStop(0.75, `rgba(155, 95, 255, ${0.05 * flicker})`);
        screenGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = screenGlow;
        ctx.fillRect(0, 0, w, h);

        const floorY = cy + 195;
        const floorGrad = ctx.createRadialGradient(cx, floorY, 20, cx, floorY, 340);
        floorGrad.addColorStop(0, `rgba(145, 215, 255, ${0.12 * flicker})`);
        floorGrad.addColorStop(0.5, `rgba(155, 105, 255, ${0.05 * flicker})`);
        floorGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.save();
        ctx.translate(cx, floorY);
        ctx.scale(1.4, 0.22);
        ctx.fillStyle = floorGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 320, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        for (const m of motes) {
        m.phase += m.speed;
        m.x += m.vx + Math.sin(t * 0.8 + m.phase) * 0.14;
        m.y += m.vy;
        if (m.y < cy - 180) {
        m.y = cy + 170;
        m.x = cx + (Math.random() - 0.5) * 660;
    }

    const normDist = Math.hypot((m.x - cx) / 360, (m.y - cy) / 200);
    const edgeFade = Math.max(0, 1 - Math.pow(normDist, 1.7));
    const twinkle = 0.3 + 0.7 * Math.sin(m.phase);
    const alpha = edgeFade * twinkle * 0.72;

    if (alpha <= 0.01) continue;
        const rgb = m.isViolet ? '210, 175, 255' : '195, 248, 255';
        ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
    beamRafId = requestAnimationFrame(renderAtmosphere);
};

renderAtmosphere();
};

watch(
    () => isIntroActive.value,
    (intro) => {
    if (!intro) {
    requestAnimationFrame(() => startBeamAnimation());
    }
    }
);
watch(
    () => isAuthenticated.value,
    async () => {
        await loadCatalog();
        await loadPersonalPicks();
        resetAutoPlay();
    }
);
const formatGenres = (raw: unknown): string => {
    if (Array.isArray(raw)) return raw.join(', ');
    if (typeof raw === 'string') {
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.join(', ');
        } catch {
            return raw;
        }
    }
    return '';
};

const isPickInLibrary = (title: string) => {
    const clean = String(title || '').trim().toLowerCase();
    if (!clean) return false;
    return (
        recentlySavedTitles.value.includes(clean) ||
        userPersonalMovies.value.some((m) => String(m.title || '').trim().toLowerCase() === clean)
    );
};

const handleAddPickToLibrary = async (pick: PersonalPickMovie) => {
    if (!user.value?.users_id || !pick?.movies_id || isPickInLibrary(pick.title)) return;
    savingPickId.value = pick.movies_id;
    try {
        await moviesApi.addToWatchHistory({
            movies_id: String(pick.movies_id),
            users_id: user.value.users_id,
            status: 'planned',
        });
        recentlySavedTitles.value.push(String(pick.title || '').trim().toLowerCase());
        const updatedUserMovies = await moviesApi.getUserMovies();
        if (Array.isArray(updatedUserMovies)) {
            userPersonalMovies.value = updatedUserMovies;
        }
    } finally {
        savingPickId.value = null;
    }
};

const missingPicksCount = computed(() => {
    if (!loadingPersonalPicks.value) return 0;
    if (personalPicks.value.length === 0) return 0;
    return Math.max(0, 20 - personalPicks.value.length);
});

const restoreCachedPicks = () => {
    const key = getPicksCacheKey();
    if (!key) return;
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const cached = JSON.parse(raw);
        if (Array.isArray(cached) && cached.length > 0) {
            // Сразу выкидываем из кэша фильмы, которые уже отмечены просмотренными в userPersonalMovies
            const watchedTitles = new Set(
                userPersonalMovies.value
                    .filter((m) => String(m.status || '').toLowerCase() === 'watched')
                    .map((m) => String(m.title || '').trim().toLowerCase())
            );
            personalPicks.value = cached.filter(
                (p: PersonalPickMovie) => !watchedTitles.has(String(p.title || '').trim().toLowerCase())
            );
        }
    } catch {
        // ignore
    }
};

const savePicksToCache = (picks: PersonalPickMovie[]) => {
    const key = getPicksCacheKey();
    if (!key) return;
    try {
        localStorage.setItem(key, JSON.stringify(picks));
    } catch {
        // ignore
    }
};

const loadPersonalPicks = async () => {
    if (!isAuthenticated.value) {
        personalPicks.value = [];
        return;
    }

    // Мгновенно восстанавливаем оставшиеся карточки из кэша, чтобы при возврате после просмотра
    // не мигал весь блок, а пустым светился только 1 заменяемый слот
    restoreCachedPicks();
    loadingPersonalPicks.value = true;

    try {
        const picks = await moviesApi.getPersonalPicks();
        const validPicks = Array.isArray(picks) ? picks : [];
        personalPicks.value = validPicks;
        savePicksToCache(validPicks);
    } catch {
        if (!personalPicks.value.length) {
            personalPicks.value = [];
        }
    } finally {
        loadingPersonalPicks.value = false;
    }
};

const handleDismissPick = async (movieId: string) => {
    const targetId = String(movieId || '').trim();
    if (!targetId || dismissingPickIds.value.includes(targetId)) return;

    dismissingPickIds.value = [...dismissingPickIds.value, targetId];
    try {
        const updated = await moviesApi.dismissPersonalPick(targetId);
        // Обновляем список только когда завершились все параллельные удаления,
        // чтобы не затереть карточку, которая ещё в процессе замены
        dismissingPickIds.value = dismissingPickIds.value.filter((id) => id !== targetId);

        if (Array.isArray(updated)) {
            if (dismissingPickIds.value.length === 0) {
                personalPicks.value = updated;
                savePicksToCache(updated);
            } else {
                // Пока другие карточки ещё удаляются — просто убираем текущую и оставляем остальные на месте
                const remaining = personalPicks.value.filter((p) => String(p.movies_id) !== targetId);
                personalPicks.value = remaining;
            }
        }
    } catch {
        dismissingPickIds.value = dismissingPickIds.value.filter((id) => id !== targetId);
    }
};


onMounted(async () => {
    window.addEventListener('scroll', handlePageScroll, { passive: true });
    await loadCatalog();
    await loadPersonalPicks();
    resetAutoPlay();
    timecodeTimer = window.setInterval(() => {
        frameCounter.value += 1;
    }, 1000 / 24);
    thoughtTimer = window.setInterval(() => {
        thoughtIndex.value += 1;
    }, 6000);
    if (!isIntroActive.value) {
        startBeamAnimation();
    }
});

onUnmounted(() => {
    window.removeEventListener('scroll', handlePageScroll);
    if (beamRafId) cancelAnimationFrame(beamRafId);
    if (slideTimer) window.clearInterval(slideTimer);
    if (timecodeTimer) window.clearInterval(timecodeTimer);
    if (thoughtTimer) window.clearInterval(thoughtTimer);
});


</script>

<style scoped>

.main-page {
    width: 100%;
    min-height: 100vh;
    background: transparent;
    position: relative;
    overflow-x: hidden;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.cinema-center-stage {
    position: relative;
    width: 100%;
    height: 100vh;
    min-height: 100vh;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 4;
}

.projector-beam-canvas {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 100vw;
    height: 100vh;
    pointer-events: none;
    z-index: 3;
    -webkit-mask-image: radial-gradient(ellipse 68% 65% at 50% 44%, #000 45%, transparent 82%);
    mask-image: radial-gradient(ellipse 68% 65% at 50% 44%, #000 45%, transparent 82%);
}

/* ============================================================
   БОКОВЫЕ HUD-ПАНЕЛИ ДЛЯ АВТОРИЗОВАННОГО ПОЛЬЗОВАТЕЛЯ
   ============================================================ */
.side-hud-panel {
    position: absolute;
    top: 44%;
    transform: translateY(-50%);
    width: 248px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    z-index: 6;
}

/* Левая карточка-портал с мини-сферой ИИ */
.ai-portal-card {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    border-radius: 18px;
    background: linear-gradient(135deg, rgba(14, 24, 48, 0.78), rgba(28, 16, 54, 0.85));
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(155, 200, 255, 0.35);
    box-shadow:
        0 14px 34px rgba(4, 6, 18, 0.6),
        0 0 26px rgba(0, 242, 254, 0.16),
        inset 0 0 18px rgba(155, 105, 255, 0.14);
    cursor: pointer;
    text-align: left;
    transition: all 0.3s ease;
}

.ai-portal-card:hover {
    border-color: #ffffff;
    transform: translateY(-2px);
    box-shadow:
        0 18px 40px rgba(4, 6, 18, 0.7),
        0 0 34px rgba(0, 242, 254, 0.32),
        0 0 50px rgba(165, 105, 255, 0.25);
}

.mini-orb-wrap {
    position: relative;
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
}

.mini-orb-halo {
    position: absolute;
    inset: -8px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(0, 242, 254, 0.4), rgba(165, 105, 255, 0.25), transparent 72%);
    filter: blur(6px);
    animation: miniOrbPulse 3.5s ease-in-out infinite alternate;
}

.mini-orb-ring {
    position: absolute;
    inset: -2px;
    border-radius: 50%;
    border: 1px dashed rgba(175, 225, 255, 0.65);
    animation: spinMiniOrb 10s linear infinite;
}

.mini-orb-core {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #ffffff 0%, #74e8ff 42%, #9a6bff 88%);
    box-shadow: 0 0 16px #00f2fe, inset 0 0 8px #ffffff;
}

.ai-portal-meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
}

.ai-portal-eyebrow {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #9beeff;
}

.ai-portal-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: #ffffff;
}

/* Поток размышлений ИИ под мини-сферой */
.ai-thought-stream {
    padding: 14px 16px;
    border-radius: 16px;
    background: linear-gradient(145deg, rgba(11, 17, 34, 0.62), rgba(18, 13, 34, 0.72));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(145, 180, 255, 0.18);
    min-height: 108px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.thought-header {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #b49cff;
}

.thought-pulse-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #00f2fe;
    box-shadow: 0 0 8px #00f2fe;
    animation: recBlink 1.6s ease-in-out infinite;
}

.thought-text {
    margin: 0;
    font-size: 0.78rem;
    line-height: 1.48;
    color: rgba(226, 238, 252, 0.78);
}

.thought-fade-enter-active,
.thought-fade-leave-active {
    transition: opacity 0.45s ease, transform 0.45s ease;
}
.thought-fade-enter-from {
    opacity: 0;
    transform: translateY(5px);
}
.thought-fade-leave-to {
    opacity: 0;
    transform: translateY(-5px);
}

/* Правый блок: Новое в библиотеке */
.side-panel-header {
    margin-bottom: 10px;
}

.side-panel-eyebrow {
    display: block;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.15em;
    color: #a996ff;
    margin-bottom: 3px;
}

.side-panel-title {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 600;
    color: #eef6ff;
}

.recent-movies-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.recent-movie-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 10px;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all 0.2s ease;
}

.recent-movie-item:hover {
    background: rgba(135, 170, 255, 0.1);
    border-color: rgba(155, 195, 255, 0.25);
}

.recent-movie-item.is-selected {
    background: rgba(0, 242, 254, 0.1);
    border-color: rgba(110, 215, 255, 0.42);
}

.recent-movie-thumb {
    width: 32px;
    height: 44px;
    border-radius: 6px;
    object-fit: cover;
    flex-shrink: 0;
    background: rgba(255, 255, 255, 0.05);
}

.recent-movie-thumb.is-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
}

.recent-movie-meta {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.recent-movie-name {
    font-size: 0.8rem;
    font-weight: 600;
    color: #edf6ff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.recent-movie-sub {
    font-size: 0.7rem;
    color: rgba(210, 226, 248, 0.56);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

/* ============================================================
   ПАРЯЩИЕ КАПСУЛЫ-ПРИМЕРЫ ЗАПРОСОВ ВОКРУГ ЭКРАНА (ДЛЯ ГОСТЕЙ)
   ============================================================ */
.floating-prompts-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 6;
    transition: transform 0.35s ease-out;
}

.orbit-arcs-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
}

.floating-prompt-chip {
    position: absolute;
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 11px 20px;
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(16, 28, 56, 0.85), rgba(32, 18, 62, 0.9));
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(155, 210, 255, 0.55);
    box-shadow:
        0 12px 32px rgba(4, 6, 18, 0.7),
        0 0 22px rgba(0, 242, 254, 0.22),
        0 0 38px rgba(155, 100, 255, 0.18),
        inset 0 0 18px rgba(135, 195, 255, 0.16);
    color: #f4f9ff;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.04em;
    text-shadow: 0 0 12px rgba(140, 215, 255, 0.45);
    cursor: pointer;
    transition: border-color 0.25s ease, box-shadow 0.25s ease, color 0.25s ease, background 0.25s ease;
    animation: chipFloat 6s ease-in-out infinite alternate, chipGlowBreath 4s ease-in-out infinite alternate;
}

.floating-prompt-chip:hover {
    border-color: #ffffff;
    background: linear-gradient(135deg, rgba(22, 42, 82, 0.95), rgba(46, 24, 86, 0.95));
    box-shadow:
        0 0 30px rgba(0, 242, 254, 0.48),
        0 0 54px rgba(165, 105, 255, 0.38),
        inset 0 0 22px rgba(200, 235, 255, 0.28);
    color: #ffffff;
}

.chip-spark {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 0 8px #00f2fe, 0 0 16px #00f2fe, 0 0 24px #b48eff;
    flex-shrink: 0;
}

.chip-pos-1 { top: 15%; left: 9%; animation-delay: 0s; }
.chip-pos-2 { top: 17%; right: 9%; animation-delay: -1.5s; }
.chip-pos-3 { bottom: 25%; left: 50%; transform: translateX(-50%); animation-name: chipFloatCenter; animation-delay: -3s; }
.chip-pos-4 { top: 43%; left: 4.5%; animation-delay: -2.2s; }
.chip-pos-5 { top: 45%; right: 4.5%; animation-delay: -4.1s; }
.chip-pos-6 { bottom: 29%; left: 11%; animation-delay: -1.1s; }
.chip-pos-7 { bottom: 28%; right: 10%; animation-delay: -3.6s; }

.chip-depth-far { font-size: 11px; padding: 8px 15px; opacity: 0.82; }
.chip-depth-mid { font-size: 11.5px; padding: 9px 17px; opacity: 0.92; }

/* Нижняя телеметрия кинозала */
.hall-telemetry-bar {
    position: absolute;
    bottom: 44px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 24px;
    padding: 10px 26px;
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(12, 18, 34, 0.65), rgba(20, 14, 38, 0.74));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(145, 185, 255, 0.22);
    box-shadow: 0 10px 30px rgba(4, 6, 18, 0.55);
    z-index: 6;
    pointer-events: none;
}

.telemetry-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
}

.telemetry-value {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #9beeff;
    text-shadow: 0 0 10px rgba(0, 242, 254, 0.4);
}

.telemetry-label {
    font-size: 10px;
    letter-spacing: 0.04em;
    color: rgba(215, 228, 248, 0.55);
}

.telemetry-divider {
width: 1px;
height: 22px;
background: linear-gradient(180deg, transparent, rgba(165, 155, 255, 0.35), transparent);
}
/* ============================================================
ШИРОКОФОРМАТНЫЙ КИНОЭКРАН + КНОПКА AI-РАНДОМАЙЗЕРА
============================================================ */
.cinema-screen-wrapper {
position: relative;
width: min(640px, 52vw);
display: flex;
flex-direction: column;
align-items: center;
z-index: 5;
transform-style: preserve-3d;
transition: transform 0.25s ease-out;
}
.cinema-canvas-frame {
position: relative;
width: 100%;
min-height: 278px;
border-radius: 10px;
background: linear-gradient(160deg, rgba(14, 22, 42, 0.82), rgba(18, 12, 34, 0.9));
backdrop-filter: blur(18px);
-webkit-backdrop-filter: blur(18px);
border: 1px solid rgba(190, 225, 255, 0.35);
box-shadow:
0 0 60px rgba(175, 225, 255, 0.22),
0 0 120px rgba(140, 95, 255, 0.14),
0 30px 70px rgba(0, 0, 0, 0.85),
inset 0 0 40px rgba(210, 240, 255, 0.08);
overflow: hidden;
display: flex;
align-items: center;
transition: border-color 0.4s ease, box-shadow 0.4s ease;
}

.screen-hud-top,
.screen-hud-bottom {
position: absolute;
left: 18px;
right: 18px;
display: flex;
align-items: center;
justify-content: space-between;
font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
font-size: 9.5px;
letter-spacing: 0.14em;
color: rgba(180, 215, 255, 0.48);
z-index: 3;
pointer-events: none;
}
.screen-hud-top { top: 12px; }
.screen-hud-bottom { bottom: 11px; }
.hud-rec {
display: inline-flex;
align-items: center;
gap: 6px;
}
.hud-rec-dot {
width: 5px;
height: 5px;
border-radius: 50%;
background: #00f2fe;
box-shadow: 0 0 8px #00f2fe;
animation: recBlink 1.8s ease-in-out infinite;
}

.screen-vignette {
position: absolute;
inset: 0;
background:
radial-gradient(ellipse at center, transparent 35%, rgba(6, 9, 18, 0.72) 100%),
linear-gradient(90deg, rgba(8, 12, 24, 0.65) 0%, rgba(8, 12, 24, 0.35) 50%, rgba(8, 12, 24, 0.78) 100%);
pointer-events: none;
}
.screen-scanline {
position: absolute;
inset: 0;
background: linear-gradient(180deg, transparent 0%, rgba(180, 235, 255, 0.045) 50%, transparent 100%);
height: 40%;
pointer-events: none;
animation: holoScan 8s linear infinite;
}
.welcome-content {
position: relative;
z-index: 2;
width: 100%;
padding: 44px 42px;
display: flex;
flex-direction: column;
align-items: center;
text-align: center;
gap: 12px;
}
.welcome-title {
margin: 0;
font-size: 1.85rem;
font-weight: 700;
letter-spacing: 0.14em;
background: linear-gradient(90deg, #dff6ff 0%, #ffffff 50%, #cbb6ff 100%);
-webkit-background-clip: text;
background-clip: text;
-webkit-text-fill-color: transparent;
}
.welcome-subtitle {
margin: 0;
max-width: 470px;
font-size: 0.9rem;
line-height: 1.55;
color: rgba(225, 236, 252, 0.78);
}

.screen-kicker {
display: inline-flex;
align-items: center;
gap: 8px;
font-size: 10px;
font-weight: 700;
letter-spacing: 0.18em;
color: #9beeff;
text-transform: uppercase;
}

.screen-actions {
display: flex;
align-items: center;
flex-wrap: wrap;
gap: 8px;
margin-top: 6px;
}
.screen-btn-primary {
padding: 8px 16px;
border-radius: 999px;
background: linear-gradient(135deg, rgba(0, 242, 254, 0.24), rgba(155, 95, 255, 0.3));
border: 1px solid rgba(185, 210, 255, 0.48);
color: #ffffff;
font-size: 11.5px;
font-weight: 600;
letter-spacing: 0.04em;
cursor: pointer;
transition: all 0.25s ease;
}
.screen-btn-primary:hover:not(:disabled) {
background: linear-gradient(135deg, rgba(0, 242, 254, 0.38), rgba(165, 105, 255, 0.46));
border-color: #ffffff;
box-shadow: 0 0 22px rgba(145, 165, 255, 0.45);
}
.screen-btn-primary:disabled {
opacity: 0.72;
cursor: default;
border-color: rgba(110, 231, 183, 0.45);
color: #9ef5d2;
}

/* Контролы под экраном + Кнопка AI-рандомайзера */
.holo-controls {
display: flex;
align-items: center;
gap: 12px;
margin-top: 16px;
}
.holo-nav-btn {
width: 28px;
height: 28px;
border-radius: 50%;
border: 1px solid rgba(145, 175, 255, 0.22);
background: rgba(12, 18, 34, 0.65);
color: rgba(230, 244, 255, 0.8);
font-size: 16px;
line-height: 1;
cursor: pointer;
transition: all 0.2s ease;
}
.holo-nav-btn:hover {
border-color: rgba(175, 155, 255, 0.7);
color: #ffffff;
}
.holo-dots {
display: flex;
align-items: center;
gap: 6px;
}
.holo-dot {
width: 6px;
height: 6px;
padding: 0;
border-radius: 999px;
border: none;
background: rgba(165, 185, 255, 0.26);
cursor: pointer;
transition: all 0.3s ease;
}
.holo-dot.is-active {
width: 18px;
background: linear-gradient(90deg, #00f2fe, #b48eff);
box-shadow: 0 0 10px rgba(120, 195, 255, 0.6);
}


@keyframes spinMiniOrb {
0% { transform: rotate(0deg); }
100% { transform: rotate(360deg); }
}
@keyframes miniOrbPulse {
0% { transform: scale(0.9); opacity: 0.7; }
100% { transform: scale(1.12); opacity: 1; }
}
@keyframes recBlink {
0%, 100% { opacity: 1; }
50% { opacity: 0.25; }
}
@keyframes chipFloat {
0% { transform: translateY(-5px); }
100% { transform: translateY(6px); }
}
@keyframes chipFloatCenter {
0% { transform: translate(-50%, -4px); }
100% { transform: translate(-50%, 6px); }
}
@keyframes chipGlowBreath {
0% {
border-color: rgba(135, 200, 255, 0.42);
box-shadow: 0 12px 30px rgba(4, 6, 18, 0.65), 0 0 16px rgba(0, 242, 254, 0.15);
}
100% {
border-color: rgba(185, 155, 255, 0.72);
box-shadow: 0 14px 34px rgba(4, 6, 18, 0.75), 0 0 28px rgba(0, 242, 254, 0.28);
}
}
@keyframes holoScan {
0% { transform: translateY(-100%); }
100% { transform: translateY(320%); }
}
.projector-boot-enter-active {
transition: opacity 1.6s ease 0.7s, transform 1.6s cubic-bezier(0.22, 1, 0.36, 1) 0.7s;
}
.projector-boot-enter-from {
opacity: 0;
transform: translateY(-50px) scale(0.8);
}
.holo-slide-enter-active {
transition:
opacity 0.95s cubic-bezier(0.22, 1, 0.36, 1),
transform 0.95s cubic-bezier(0.22, 1, 0.36, 1),
filter 0.85s ease;
}
.holo-slide-leave-active {
transition:
opacity 0.65s cubic-bezier(0.4, 0, 0.2, 1),
transform 0.65s cubic-bezier(0.4, 0, 0.2, 1),
filter 0.6s ease;
}
.holo-slide-enter-from {
opacity: 0;
transform: scale(0.975);
filter: blur(6px);
}
.holo-slide-leave-to {
opacity: 0;
transform: scale(1.015);
filter: blur(6px);
}
@media (max-width: 1180px) {
.side-hud-panel {
display: none;
}
.cinema-screen-wrapper {
width: min(640px, 88vw);
}
}

.central-oracle-stage {
    position: relative;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.25s ease-out;
}

.side-hud-right {
    right: 36px;
    top: 50%;
    width: 310px;
    padding: 0;
    background: transparent;
    border: none;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
}

.side-hud-right-box {
    padding: 16px;
    border-radius: 18px;
    background: linear-gradient(145deg, rgba(12, 18, 34, 0.65), rgba(20, 14, 38, 0.74));
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(145, 185, 255, 0.2);
    box-shadow: 0 18px 42px rgba(4, 6, 18, 0.55);
}

/* Окошко превью над списком (полный комментарий ИИ) */
.right-preview-card {
    padding: 16px;
    border-radius: 18px;
    background: linear-gradient(145deg, rgba(16, 26, 52, 0.85), rgba(30, 16, 54, 0.9));
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border: 1px solid rgba(155, 205, 255, 0.38);
    box-shadow:
        0 16px 38px rgba(4, 6, 18, 0.65),
        0 0 24px rgba(0, 242, 254, 0.16);
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.preview-card-top {
    display: flex;
    align-items: flex-start;
    gap: 12px;
}

.preview-card-poster {
    width: 54px;
    height: 78px;
    border-radius: 8px;
    object-fit: cover;
    flex-shrink: 0;
    border: 1px solid rgba(190, 220, 255, 0.35);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.5);
}

.preview-card-poster.is-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.06);
    font-size: 20px;
}

.preview-card-meta {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.preview-card-badge {
    font-size: 8.5px;
    font-weight: 700;
    letter-spacing: 0.15em;
    color: #00f2fe;
}

.preview-card-title {
    margin: 0;
    font-size: 0.92rem;
    font-weight: 700;
    line-height: 1.28;
    color: #ffffff;
}

.preview-card-year {
    font-size: 0.74rem;
    color: #cbb6ff;
}

.preview-card-comment {
    margin: 0;
    padding-top: 10px;
    border-top: 1px solid rgba(155, 195, 255, 0.18);
    font-size: 0.78rem;
    line-height: 1.5;
    color: rgba(232, 242, 255, 0.88);
    max-height: 155px;
    overflow-y: auto;
    padding-right: 4px;
}

.preview-card-comment::-webkit-scrollbar {
    width: 3px;
}

.preview-card-comment::-webkit-scrollbar-thumb {
    background: rgba(155, 195, 255, 0.3);
    border-radius: 999px;
}

.left-recommend-stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.preview-card-badge.is-violet {
    color: #c49bff;
}

.recommend-add-btn {
    width: 100%;
    padding: 8px 14px;
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.22), rgba(155, 95, 255, 0.3));
    border: 1px solid rgba(185, 210, 255, 0.45);
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.03em;
    cursor: pointer;
    transition: all 0.25s ease;
}

.recommend-add-btn:hover:not(:disabled) {
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.36), rgba(165, 105, 255, 0.46));
    border-color: #ffffff;
    box-shadow: 0 0 18px rgba(145, 165, 255, 0.4);
}

.recommend-add-btn:disabled {
    opacity: 0.78;
    cursor: default;
    border-color: rgba(110, 231, 183, 0.45);
    color: #9ef5d2;
}

.side-hud-left {
    left: 36px;
    top: 46%;
    width: 310px;
    gap: 10px;
}

.side-hud-left .ai-thought-stream {
    min-height: 74px;
    padding: 10px 14px;
}

.is-left-recommend .preview-card-comment {
    max-height: 96px;
}

@media (max-width: 820px) {
    .floating-prompts-layer,
    .hall-telemetry-bar {
        display: none;
    }
}


/* ============================================================
   НИЖНЯЯ ВИТРИНА: ПЕРСОНАЛЬНЫЕ ПОДБОРКИ ПО ВКУСАМ
   ============================================================ */
.personal-picks-section {
    position: relative;
    z-index: 5;
    width: 100%;
    padding: 36px 40px 120px;
    box-sizing: border-box;
    display: flex;
    justify-content: center;
    background: linear-gradient(180deg, transparent 0%, rgba(6, 10, 22, 0.72) 18%, rgba(6, 10, 22, 0.88) 100%);
}

.personal-picks-container {
    width: 100%;
    max-width: 1360px;
    display: flex;
    flex-direction: column;
    gap: 24px;
}

.personal-picks-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
}

.picks-eyebrow {
    display: block;
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: #00f2fe;
    margin-bottom: 6px;
}

.picks-title {
    margin: 0;
    font-size: 1.55rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    background: linear-gradient(90deg, #dff6ff 0%, #ffffff 55%, #cbb6ff 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
}

.picks-subtitle {
    margin: 6px 0 0;
    font-size: 0.84rem;
    color: rgba(215, 228, 248, 0.65);
}

.personal-picks-grid,
.picks-loading-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 18px;
}

.pick-skeleton-card {
    height: 390px;
    border-radius: 18px;
    background: linear-gradient(145deg, rgba(14, 22, 42, 0.55), rgba(22, 16, 44, 0.65));
    border: 1px solid rgba(145, 185, 255, 0.15);
    animation: miniOrbPulse 1.6s ease-in-out infinite alternate;
}

.personal-pick-card {
    border-radius: 18px;
    background: linear-gradient(155deg, rgba(12, 20, 42, 0.82), rgba(24, 14, 46, 0.88));
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid rgba(155, 195, 255, 0.24);
    box-shadow: 0 16px 38px rgba(4, 6, 18, 0.62);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}

.personal-pick-card:hover {
    transform: translateY(-4px);
    border-color: rgba(0, 242, 254, 0.55);
    box-shadow: 0 22px 46px rgba(4, 6, 18, 0.75), 0 0 26px rgba(0, 242, 254, 0.16);
}

.pick-poster-wrap {
    position: relative;
    width: 100%;
    aspect-ratio: 2 / 2.7;
    background: rgba(8, 12, 26, 0.85);
    overflow: hidden;
}

.pick-poster {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.pick-poster.is-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 36px;
}

.pick-dismiss-btn {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.25);
    background: rgba(8, 12, 24, 0.78);
    backdrop-filter: blur(8px);
    color: rgba(235, 245, 255, 0.82);
    font-size: 12px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
}

.pick-dismiss-btn:hover:not(:disabled) {
    border-color: #ff9aa8;
    color: #ff9aa8;
    background: rgba(30, 12, 24, 0.92);
}

.pick-year-badge {
    position: absolute;
    bottom: 10px;
    left: 10px;
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(8, 12, 24, 0.82);
    border: 1px solid rgba(155, 195, 255, 0.3);
    font-size: 10.5px;
    font-weight: 700;
    color: #9beeff;
}

.pick-body {
    padding: 14px 16px 16px;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.pick-title {
    margin: 0;
    font-size: 0.96rem;
    font-weight: 700;
    line-height: 1.3;
    color: #ffffff;
}

.pick-genres {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
}

.pick-genre-tag {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 9.5px;
    font-weight: 600;
    color: #d6e8ff;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid rgba(165, 195, 255, 0.2);
}

.pick-reason {
    margin: 2px 0 4px;
    font-size: 0.77rem;
    line-height: 1.45;
    color: rgba(215, 232, 255, 0.82);
}

.pick-actions {
    margin-top: auto;
    padding-top: 8px;
    display: flex;
    align-items: center;
    gap: 8px;
}

.pick-add-btn {
    flex: 1;
    padding: 8px 12px;
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.22), rgba(155, 95, 255, 0.3));
    border: 1px solid rgba(185, 210, 255, 0.45);
    color: #ffffff;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.22s ease;
}

.pick-add-btn:hover:not(:disabled) {
    border-color: #ffffff;
    box-shadow: 0 0 18px rgba(0, 242, 254, 0.32);
}

.pick-add-btn:disabled {
    opacity: 0.78;
    cursor: default;
    border-color: rgba(110, 231, 183, 0.45);
    color: #9ef5d2;
}

.pick-link-btn {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 1px solid rgba(155, 195, 255, 0.28);
    color: #9beeff;
    text-decoration: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    flex-shrink: 0;
    transition: all 0.2s ease;
}

.pick-link-btn:hover {
    border-color: #ffffff;
    color: #ffffff;
}

/* Состояние замены конкретной карточки (по клику на ✕) */
.personal-pick-card {
    position: relative;
}

.personal-pick-card.is-replacing {
    border-color: #00f2fe;
    box-shadow:
        0 0 28px rgba(0, 242, 254, 0.55),
        0 0 52px rgba(165, 105, 255, 0.42),
        inset 0 0 24px rgba(0, 242, 254, 0.22);
    animation: pickNeonPulse 1.2s ease-in-out infinite alternate;
    pointer-events: none;
}

.pick-replacing-overlay {
    position: absolute;
    inset: 0;
    z-index: 10;
    background: linear-gradient(155deg, rgba(10, 18, 38, 0.78), rgba(26, 14, 48, 0.86));
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
}

.pick-replacing-spinner {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 2px solid rgba(0, 242, 254, 0.25);
    border-top-color: #00f2fe;
    border-right-color: #c49bff;
    box-shadow: 0 0 16px rgba(0, 242, 254, 0.55);
    animation: spinMiniOrb 0.9s linear infinite;
}

.pick-replacing-text {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #9beeff;
    text-shadow: 0 0 10px rgba(0, 242, 254, 0.65);
}

.pick-skeleton-card.is-slot-refill {
    height: auto;
    min-height: 390px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    border-color: rgba(0, 242, 254, 0.35);
    box-shadow: 0 0 22px rgba(0, 242, 254, 0.15);
}

@keyframes pickNeonPulse {
    0% {
        border-color: rgba(0, 242, 254, 0.65);
        box-shadow: 0 0 22px rgba(0, 242, 254, 0.35), 0 0 40px rgba(165, 105, 255, 0.25);
    }
    100% {
        border-color: #ffffff;
        box-shadow: 0 0 36px rgba(0, 242, 254, 0.75), 0 0 64px rgba(175, 110, 255, 0.55);
    }
}


@media (max-width: 1280px) {
    .personal-picks-grid,
    .picks-loading-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }
}

@media (max-width: 820px) {
    .personal-picks-section {
        padding: 24px 20px 100px;
    }
    .personal-picks-grid,
    .picks-loading-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 520px) {
    .personal-picks-grid,
    .picks-loading-grid {
        grid-template-columns: 1fr;
    }
}

/* ============================================================
   УМНАЯ ПЛАВАЮЩАЯ КНОПКА ПРОКРУТКИ (ДЛЯ ВАС ↓ <-> НАВЕРХ ↑)
   ============================================================ */
.scroll-down-hint {
    position: fixed;
    right: 40px;
    bottom: 40px;
    z-index: 900;
    padding: 10px 16px;
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(12, 22, 46, 0.85), rgba(28, 16, 54, 0.9));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(110, 225, 255, 0.55);
    box-shadow:
        0 10px 28px rgba(4, 6, 18, 0.65),
        0 0 22px rgba(0, 242, 254, 0.35),
        0 0 38px rgba(165, 105, 255, 0.25),
        inset 0 0 14px rgba(0, 242, 254, 0.16);
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: #ffffff;
    cursor: pointer;
    overflow: hidden;
    animation: scrollPillBounce 2.4s cubic-bezier(0.36, 0, 0.66, 1) infinite;
    transition:
        border-color 0.3s ease,
        box-shadow 0.3s ease,
        background 0.3s ease,
        transform 0.25s ease;
}

/* Фиолетово-неоновый акцент, когда кнопка в режиме «НАВЕРХ» */
.scroll-down-hint.is-up-mode {
    border-color: rgba(185, 140, 255, 0.65);
    box-shadow:
        0 10px 28px rgba(4, 6, 18, 0.72),
        0 0 24px rgba(165, 105, 255, 0.42),
        0 0 40px rgba(0, 242, 254, 0.22),
        inset 0 0 14px rgba(165, 105, 255, 0.2);
}

.scroll-down-hint:hover {
    animation-play-state: paused;
    transform: translateY(-2px) scale(1.05);
    border-color: #ffffff;
    background: linear-gradient(135deg, rgba(18, 34, 68, 0.95), rgba(40, 20, 72, 0.95));
    box-shadow:
        0 14px 34px rgba(4, 6, 18, 0.75),
        0 0 32px rgba(0, 242, 254, 0.65),
        0 0 54px rgba(175, 110, 255, 0.45),
        inset 0 0 18px rgba(255, 255, 255, 0.25);
}

.scroll-down-glow {
    position: absolute;
    inset: 0;
    background: linear-gradient(110deg, transparent 20%, rgba(0, 242, 254, 0.28) 50%, transparent 80%);
    transform: translateX(-120%);
    animation: scrollShimmer 3.2s ease-in-out infinite;
    pointer-events: none;
}

.scroll-down-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    background: linear-gradient(90deg, #9beeff 0%, #ffffff 55%, #d6bfff 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 0 8px rgba(0, 242, 254, 0.5));
}

.scroll-chevrons-stack {
    position: relative;
    width: 18px;
    height: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

/* Плавный разворот стрелок на 180° вверх при скролле вниз */
.scroll-down-hint.is-up-mode .scroll-chevrons-stack {
    transform: rotate(180deg);
}

.scroll-chevron {
    position: absolute;
    width: 17px;
    height: 17px;
    color: #00f2fe;
    filter: drop-shadow(0 0 6px #00f2fe) drop-shadow(0 0 12px #b48eff);
}

.chev-1 {
    top: -1px;
    animation: chevronCascade 1.6s ease-in-out infinite;
}

.chev-2 {
    top: 5px;
    color: #d6bfff;
    animation: chevronCascade 1.6s ease-in-out 0.28s infinite;
}



</style>