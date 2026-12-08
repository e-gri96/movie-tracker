import { ref, computed } from 'vue';

export interface GenreNode {
    id: number | string;
    name: string;
    category: 'genre' | 'format' | 'year' | 'country';
    side: 'left' | 'right';
    x: number;
    y: number;
    startX: number;
    startY: number;
    scale: number;
    opacity: number;
}

const RIGHT_CLOUD_PRESETS: Array<{ id: string; name: string; category: 'year' | 'country' | 'format' }> = [
    { id: 'year-2026', name: '2026', category: 'year' },
    { id: 'year-2025', name: '2025', category: 'year' },
    { id: 'year-2020s', name: '2020-е', category: 'year' },
    { id: 'year-2010s', name: '2010-е', category: 'year' },
    { id: 'year-2000s', name: '2000-е', category: 'year' },
    { id: 'year-1990s', name: '90-е', category: 'year' },
    { id: 'country-ru', name: 'Россия', category: 'country' },
    { id: 'country-ussr', name: 'СССР', category: 'country' },
    { id: 'country-us', name: 'США', category: 'country' },
    { id: 'country-kr', name: 'Корея', category: 'country' },
    { id: 'country-jp', name: 'Япония', category: 'country' },
    { id: 'country-fr', name: 'Франция', category: 'country' },
    { id: 'country-gb', name: 'Британия', category: 'country' },
    { id: 'country-es', name: 'Испания', category: 'country' },
    { id: 'country-it', name: 'Италия', category: 'country' },
    { id: 'country-de', name: 'Германия', category: 'country' },
    { id: 'country-tr', name: 'Турция', category: 'country' },
    { id: 'country-in', name: 'Индия', category: 'country' },
    { id: 'format-movie', name: 'Фильм', category: 'format' },
    { id: 'format-series', name: 'Сериал', category: 'format' },
    { id: 'format-anime', name: 'Аниме', category: 'format' },
    { id: 'format-cartoon', name: 'Мультфильм', category: 'format' },
];

export function useGenreCloud(options: {
    isAiLoading: { value: boolean };
    textEnergy: { value: number };
    onDropToCore: (payload: { prompt: string; genreNames: string[] }) => void;
}) {
    const genreNodes = ref<GenreNode[]>([]);
    const selectedGenreIds = ref<Array<number | string>>([]);
    const draggedGenreIndex = ref<number | null>(null);
    const hasMovedDuringDrag = ref(false);
    const currentDragIds = ref<Array<number | string>>([]);

    const genreDragOffset = ref({ x: 0, y: 0 });
    let localGroupStartCoords: Array<{ id: number | string; x: number; y: number }> = [];
    let clusterRafId: number | null = null;
    let latestLeaderTarget = { x: 0, y: 0 };

    const mapGenresToCloud = (genres: Array<{ id: number | string; name: string }>) => {
        const innerWidth = window.innerWidth;
        const innerHeight = window.innerHeight;
        const columnsCount = 3;
        const stepX = 118;
        const stepY = 92;

        const leftCenterX = (-innerWidth / 2) + 235;
        const leftCenterY = (-innerHeight / 2) + 170;

        const leftNodes: GenreNode[] = genres.map((item, index) => {
            const col = index % columnsCount;
            const row = Math.floor(index / columnsCount);
            let finalX = leftCenterX + (col - (columnsCount - 1) / 2) * stepX;
            let finalY = leftCenterY + (row - 1) * stepY;
            finalX += row % 2 === 0 ? 28 : -16;
            finalY += col % 2 === 0 ? 8 : -8;

            return {
                id: item.id,
                name: item.name,
                category: 'genre',
                side: 'left',
                x: finalX,
                y: finalY,
                startX: finalX,
                startY: finalY,
                scale: 1,
                opacity: 0.82,
            };
        });

        const rightCenterX = (innerWidth / 2) - 235;
        const rightCenterY = (-innerHeight / 2) + 170;

        const rightNodes: GenreNode[] = RIGHT_CLOUD_PRESETS.map((item, index) => {
            const col = index % columnsCount;
            const row = Math.floor(index / columnsCount);
            let finalX = rightCenterX + (col - (columnsCount - 1) / 2) * stepX;
            let finalY = rightCenterY + (row - 1) * stepY;
            finalX += row % 2 === 0 ? -28 : 16;
            finalY += col % 2 === 0 ? -8 : 8;

            return {
                id: item.id,
                name: item.name,
                category: item.category,
                side: 'right',
                x: finalX,
                y: finalY,
                startX: finalX,
                startY: finalY,
                scale: 1,
                opacity: 0.82,
            };
        });

        genreNodes.value = [...leftNodes, ...rightNodes];
    };

    const selectedLinesCoordinates = computed(() => {
        if (selectedGenreIds.value.length < 2) return [];

        const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
        const halfWidth = window.innerWidth / 2;
        const halfHeight = window.innerHeight / 2;

        const buildGroupLines = (nodesGroup: GenreNode[]) => {
            if (nodesGroup.length < 2) return;
            for (let i = 0; i < nodesGroup.length - 1; i++) {
                const current = nodesGroup[i];
                const next = nodesGroup[i + 1];
                if (current && next) {
                    lines.push({
                        x1: halfWidth + current.x,
                        y1: halfHeight + current.y,
                        x2: halfWidth + next.x,
                        y2: halfHeight + next.y,
                    });
                }
            }
            if (nodesGroup.length > 2) {
                const first = nodesGroup[0];
                const last = nodesGroup[nodesGroup.length - 1];
                if (first && last) {
                    lines.push({
                        x1: halfWidth + last.x,
                        y1: halfHeight + last.y,
                        x2: halfWidth + first.x,
                        y2: halfHeight + first.y,
                    });
                }
            }
        };

        const orderedSelectedNodes = selectedGenreIds.value
            .map((id) => genreNodes.value.find((node) => node.id?.toString() === id?.toString()))
            .filter((node): node is GenreNode => Boolean(node));

        buildGroupLines(orderedSelectedNodes.filter((n) => n.side === 'left'));
        buildGroupLines(orderedSelectedNodes.filter((n) => n.side === 'right'));

        return lines;
    });

    const animateGenreReturn = (genre: GenreNode) => {
        genre.scale = 1;
        genre.opacity = 0.82;
        genre.x = genre.startX;
        genre.y = genre.startY;
    };

    const runSmoothClusterLoop = () => {
        if (draggedGenreIndex.value === null || !hasMovedDuringDrag.value) {
            clusterRafId = null;
            return;
        }

        const leaderGenre = genreNodes.value[draggedGenreIndex.value];
        if (!leaderGenre) return;

        leaderGenre.x += (latestLeaderTarget.x - leaderGenre.x) * 0.45;
        leaderGenre.y += (latestLeaderTarget.y - leaderGenre.y) * 0.45;

        const followerIds = currentDragIds.value.filter(
            (id) => id.toString() !== leaderGenre.id.toString()
        );

        let maxEnergy = 0;
        const coreTargetY = -110;

        genreNodes.value.forEach((node) => {
            if (!currentDragIds.value.some((id) => id.toString() === node.id.toString())) return;

            if (node.id.toString() !== leaderGenre.id.toString()) {
                const followerIdx = followerIds.findIndex(
                    (id) => id.toString() === node.id.toString()
                );
                const angle = (followerIdx / Math.max(1, followerIds.length)) * Math.PI * 2 - Math.PI / 4;
                const clusterRadius = 72;
                const targetX = leaderGenre.x + Math.cos(angle) * clusterRadius;
                const targetY = leaderGenre.y + Math.sin(angle) * clusterRadius;

                node.x += (targetX - node.x) * 0.14;
                node.y += (targetY - node.y) * 0.14;
            }

            const distanceToCore = Math.hypot(node.x, node.y - coreTargetY);
            if (distanceToCore < 150) {
                const pullProgress = (150 - distanceToCore) / 150;
                node.scale += (Math.max(0.62, 1 - pullProgress * 0.3) - node.scale) * 0.2;
                node.opacity += (Math.max(0.45, 1 - pullProgress * 0.45) - node.opacity) * 0.2;
                maxEnergy = Math.max(maxEnergy, pullProgress * 0.7);
            } else {
                node.scale += (1.05 - node.scale) * 0.2;
                node.opacity += (1 - node.opacity) * 0.2;
            }
        });

        options.textEnergy.value = maxEnergy;
        clusterRafId = requestAnimationFrame(runSmoothClusterLoop);
    };

    const onGenreDrag = (event: MouseEvent) => {
        if (draggedGenreIndex.value === null) return;

        const leaderStart = localGroupStartCoords[draggedGenreIndex.value];
        if (!leaderStart) return;

        const mouseXFromCenter = event.clientX - window.innerWidth / 2;
        const mouseYFromCenter = event.clientY - window.innerHeight / 2;

        const targetX = mouseXFromCenter - genreDragOffset.value.x;
        const targetY = mouseYFromCenter - genreDragOffset.value.y;

        const moveDistance = Math.hypot(targetX - leaderStart.x, targetY - leaderStart.y);
        if (moveDistance < 5 && !hasMovedDuringDrag.value) return;

        latestLeaderTarget = { x: targetX, y: targetY };

        if (!hasMovedDuringDrag.value) {
            hasMovedDuringDrag.value = true;
            if (!clusterRafId) {
                clusterRafId = requestAnimationFrame(runSmoothClusterLoop);
            }
        }
    };

    const stopGenreDrag = () => {
        if (clusterRafId) {
            cancelAnimationFrame(clusterRafId);
            clusterRafId = null;
        }
        if (draggedGenreIndex.value === null) return;

        const leaderGenre = genreNodes.value[draggedGenreIndex.value];

        document.removeEventListener('mousemove', onGenreDrag);
        document.removeEventListener('mouseup', stopGenreDrag);

        if (!hasMovedDuringDrag.value && leaderGenre) {
            const isAlreadySelected = selectedGenreIds.value.some(
                (id) => id.toString() === leaderGenre.id.toString()
            );

            selectedGenreIds.value = isAlreadySelected
                ? selectedGenreIds.value.filter((id) => id.toString() !== leaderGenre.id.toString())
                : [...selectedGenreIds.value, leaderGenre.id];

            draggedGenreIndex.value = null;
            currentDragIds.value = [];
            localGroupStartCoords = [];
            return;
        }

        const draggedGenres = genreNodes.value.filter((g) => currentDragIds.value.includes(g.id));
        const coreTargetY = -110;
        const distanceToCore = leaderGenre
            ? Math.hypot(leaderGenre.x, leaderGenre.y - coreTargetY)
            : 999;

        if (distanceToCore < 85 && draggedGenres.length > 0) {
            const onlyGenres = draggedGenres.filter((g) => g.category === 'genre').map((g) => g.name);
            const onlyFormats = draggedGenres.filter((g) => g.category === 'format').map((g) => g.name);
            const onlyYears = draggedGenres.filter((g) => g.category === 'year').map((g) => g.name);
            const onlyCountries = draggedGenres.filter((g) => g.category === 'country').map((g) => g.name);

            draggedGenres.forEach((genre) => {
                genre.scale = 0;
                genre.opacity = 0;
            });

            const parts: string[] = [];
            if (onlyFormats.length) parts.push(`формат: ${onlyFormats.join(', ')}`);
            if (onlyGenres.length) parts.push(`жанры: ${onlyGenres.join(', ')}`);
            if (onlyCountries.length) parts.push(`страна: ${onlyCountries.join(', ')}`);
            if (onlyYears.length) parts.push(`год/эпоха: ${onlyYears.join(', ')}`);

            selectedGenreIds.value = [];

            options.onDropToCore({
                prompt: `Подбери лучший вариант (${parts.join('; ')})`,
                genreNames: onlyGenres,
            });

            setTimeout(() => {
                draggedGenres.forEach((genre) => animateGenreReturn(genre));
            }, 2000);
        } else {
            draggedGenres.forEach((genre) => animateGenreReturn(genre));
        }

        draggedGenreIndex.value = null;
        currentDragIds.value = [];
        localGroupStartCoords = [];
        options.textEnergy.value = 0;
    };

    const startGenreDrag = (event: MouseEvent, index: number) => {
        if (options.isAiLoading.value) return;

        const genre = genreNodes.value[index];
        if (!genre) return;

        draggedGenreIndex.value = index;
        hasMovedDuringDrag.value = false;

        const mouseXFromCenter = event.clientX - window.innerWidth / 2;
        const mouseYFromCenter = event.clientY - window.innerHeight / 2;
        genreDragOffset.value = {
            x: mouseXFromCenter - genre.x,
            y: mouseYFromCenter - genre.y,
        };

        currentDragIds.value = selectedGenreIds.value.includes(genre.id)
            ? [...selectedGenreIds.value]
            : [genre.id];

        localGroupStartCoords = genreNodes.value.map((g) => ({ id: g.id, x: g.x, y: g.y }));

        document.addEventListener('mousemove', onGenreDrag);
        document.addEventListener('mouseup', stopGenreDrag);
        event.preventDefault();
    };

    const getSelectedGenreNames = () =>
        genreNodes.value
            .filter(
                (g) =>
                    g.category === 'genre' &&
                    selectedGenreIds.value.some((id) => id.toString() === g.id.toString())
            )
            .map((g) => g.name);

    const clearSelectedGenres = () => {
        selectedGenreIds.value = [];
    };

    const cleanupGenreDrag = () => {
        if (clusterRafId) cancelAnimationFrame(clusterRafId);
        document.removeEventListener('mousemove', onGenreDrag);
        document.removeEventListener('mouseup', stopGenreDrag);
    };

    return {
        genreNodes,
        selectedGenreIds,
        draggedGenreIndex,
        hasMovedDuringDrag,
        currentDragIds,
        selectedLinesCoordinates,
        mapGenresToCloud,
        startGenreDrag,
        getSelectedGenreNames,
        clearSelectedGenres,
        cleanupGenreDrag,
    };
}
