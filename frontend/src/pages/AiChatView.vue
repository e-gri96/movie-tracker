<template>
    <!-- Добавили слушатель движения мыши @mousemove -->
    <div class="ai-room-page" @mousemove="handleMouseMove" @wheel.prevent="handleWheel">
        <!-- ФОНОВЫЕ ПАРЯЩИЕ ЦИФРОВЫЕ ЧАСТИЦЫ -->
        <div class="cyber-dust-container">
            <span v-for="n in 18" :key="n" class="dust-particle" :style="getRandomDustStyle(n)" />
        </div>

        <!-- ЦЕНТРАЛЬНАЯ ГОЛОГРАФИЧЕСКАЯ СФЕРА ИИ (Добавлены динамические стили :style) -->
        <div 
            ref="coreRef" 
            class="ai-core-container"
            :style="{
                transform: `translate(calc(-50% + ${coreOffset.x}px), calc(-50% + ${coreOffset.y}px)) rotateX(${coreRotation.x}deg) rotateY(${coreRotation.y}deg)`
            }"
        >
            <div class="ai-core-orbit">
                <div class="core-plasma-3" />
                <!-- Добавили класс-интенсивность :style для набора текста -->
                <div 
                    class="ai-core" 
                    :class="{ 'is-thinking': isAiLoading }"
                    :style="{ '--text-energy': textEnergy }"
                >
                    <div class="core-nucleus" />
                    <div class="core-plasma-1" />
                    <div class="core-plasma-2" />
                </div>
            </div>
            <!-- ЖИВАЯ ТЕКСТОВАЯ СТРОКА С НЕОНОВЫМ БЛИКОМ И КУРСОРOM -->
            <div class="ai-core-status">
                <Transition name="status-fade" mode="out-in">
                    <span :key="currentSystemStatus" class="status-text-wrapper">
                        <span class="status-text-glow">{{ currentSystemStatus }}</span>
                        <span class="status-cursor">_</span>
                    </span>
                </Transition>
            </div>
        </div>

        <!-- ПРОСТРАНСТВО ПАРЯЩИХ НОД -->
        <div 
            v-for="(node, index) in activeNodes" 
            :key="index"
            ref="nodeRefs"
            class="ai-node"
            :class="[
                node.role === 'user' ? 'node-user' : 'node-assistant',
                { 'is-dragging': draggedNodeIndex === index }
            ]"
            :style="{ 
                transform: `translate3d(calc(-50% + ${node.x}px), calc(-50% + ${node.y}px), ${node.z}px) scale(${node.scale})`,
                opacity: node.opacity,
                cursor: isDragging ? 'grabbing' : 'grab'
            }"
            @mousedown="startDrag($event, index)"
        >
            <div class="node-glass">
                <span class="node-tag">{{ node.role === 'user' ? 'YOU' : 'AI_ASSISTANT' }}</span>
                <p class="node-content">{{ node.content }}</p>
            </div>
            <div class="node-anchor" />
        </div>

        <!-- СИСТЕМНАЯ СТРОКА ВВОДА -->
        <div class="ai-terminal-input-zone">
            <form @submit.prevent="handleSendMessage" class="ai-input-wrapper">
                <!-- Добавили метод @input="handleTypingResponse" для отслеживания набора -->
                <input 
                    v-model="userMessage"
                    type="text" 
                    placeholder="Запросить данные у ассистента..." 
                    class="ai-terminal-input"
                    :disabled="isAiLoading"
                    @input="handleTypingResponse"
                    required
                />
                <button type="submit" class="ai-send-btn" :disabled="isAiLoading || !userMessage.trim()">
                    <svg class="send-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                </button>
            </form>
            <p v-if="aiError" class="ai-terminal-error">{{ aiError }}</p>
        </div>
    </div>
</template>



<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, computed } from 'vue';
import { sendChatMessage, type ChatMessage } from '../services/aiService';

const userMessage = ref('');
const isAiLoading = ref(false);
const aiError = ref('');
const chatHistory = ref<ChatMessage[]>([]);
const aiThinkingText = ref('');

// Состояние для перетаскивания
const draggedNodeIndex = ref<number | null>(null);
const dragOffset = ref({ x: 0, y: 0 });
const isDragging = ref(false);

// Состояние скролла и перспективы
const scrollOffset = ref(0);
const maxScrollDepth = computed(() => 5000); 

const defaultStatuses = [
    'СИНХРОНИЗАЦИЯ_КИНЕМАТОГРАФИЧЕСКОЙ_МАТРИЦЫ...',
    'ЯДРО_ИИ_АКТИВНО // ГОТОВ_К_ПОДБОРУ_РЕКОМЕНДАЦИЙ',
    'АНАЛИЗ_ТРЕНДОВ_ПРОКАТА_ЗАВЕРШЕН // СИСТЕМА_СТАБИЛЬНА',
    'СКАНИРОВАНИЕ_БАЗЫ_ДАННЫХ_КИНОЛЕНТ...',
    'НЕЙРОСЕТЬ_ЗАГРУЖЕНА // ИЩУ_СКРЫТЫЕ_ШЕДЕВРЫ',
    'ЖДУ_ВАШ_КИНЕМАТОГРАФИЧЕСКИЙ_ЗАПРОС...'
];

const currentDefaultIndex = ref(0);
let statusIntervalId: number;

interface LiveNode {
    role: 'user' | 'assistant';
    content: string;
    x: number;
    y: number;
    z: number;
    scale: number;
    opacity: number;
}
const activeNodes = ref<LiveNode[]>([]);

const coreRef = ref<HTMLElement | null>(null);
const nodeRefs = ref<HTMLElement[]>([]);

// Реактивные переменные для слежения за мышью
const coreOffset = ref({ x: 0, y: 0 });
const coreRotation = ref({ x: 0, y: 0 });

// Энергетический отклик на ввод текста (от 0 до 1)
const textEnergy = ref(0);

const currentSystemStatus = computed(() => {
    if (aiError.value) {
        return 'КРИТИЧЕСКИЙ_СБОЙ // КАНАЛ_СВЯЗИ_ПОВРЕЖДЕН';
    }
    if (isAiLoading.value) {
        // Если бэкенд уже стримит мысли ИИ — выводим их (очищая от лишних переносов строк для красоты)
        if (aiThinkingText.value) {
            return aiThinkingText.value.replace(/[\r\n]+/g, ' ').toUpperCase();
        }
        return 'АНАЛИЗ_ПРЕДПОЧТЕНИЙ // УСТАНОВКА_СВЯЗИ...';
    }
    return defaultStatuses[currentDefaultIndex.value];
});

const startStatusTicker = () => {
    statusIntervalId = window.setInterval(() => {
        if (!isAiLoading.value) {
            currentDefaultIndex.value = (currentDefaultIndex.value + 1) % defaultStatuses.length;
        }
    }, 7000);
};


onMounted(() => {
    startStatusTicker();
});

onUnmounted(() => {
    clearInterval(statusIntervalId);

    // Очищаем слушатели перетаскивания
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', stopDrag);
});

const generateNodeCoordinates = (role: 'user' | 'assistant', index: number) => {
    const innerWidth = window.innerWidth;
    const innerHeight = window.innerHeight;
    const xOffset = Math.min(240, innerWidth * 0.18); 
    
    return {
        // Сразу задаем нужную сторону по X
        x: role === 'user' ? -xOffset : xOffset,
        // СТАРТ СНИЗУ: у самой зоны ввода (переводим в относительные координаты от центра)
        y: (innerHeight - 190) - innerHeight / 2, 
        z: 0,
        scale: 0.7,   // Начинаем с чуть уменьшенного размера (эффект масштабирования)
        opacity: 0    // Полностью прозрачные в первый миг
    };
};

// Генератор случайных параметров для фоновой кибер-пыли
const getRandomDustStyle = (n: number) => {
    const size = 1.5 + (n % 3);
    const left = (n * 5.5) % 100;
    const duration = 12 + (n % 8);
    const delay = -((n * 1.7) % 10);
    return {
        width: `${size}px`,
        height: `${size}px`,
        left: `${left}%`,
        animationDuration: `${duration}s`,
        animationDelay: `${delay}s`,
    };
};

// 1. Метод слежения за мышью (плавное смещение и наклон)
// Метод слежения за мышью с расчетом 3D-наклона и магнитной деформации
const handleMouseMove = (event: MouseEvent) => {
    if (isAiLoading.value) return; 

    const { clientX, clientY } = event;
    const { innerWidth, innerHeight } = window;

    // Отклонение курсора от центра экрана (от -0.5 до 0.5)
    const deltaX = (clientX / innerWidth) - 0.5;
    const deltaY = (clientY / innerHeight) - 0.5;

    // Смещение контейнера сферы
    coreOffset.value = {
        x: deltaX * 30,
        y: deltaY * 30
    };

    // Наклон в 3D
    coreRotation.value = {
        x: -deltaY * 25,
        y: deltaX * 25
    };

    // ПЕРЕДАЕМ ДЕФОРМАЦИЮ В НАШУ СФЕРУ через CSS-переменные напрямую в DOM
    if (coreRef.value) {
        // Переводим отклонение в пиксели/проценты сжатия (макс 20px)
        const deformX = deltaX * 20;
        const deformY = deltaY * 20;
        
        const coreEl = coreRef.value.querySelector('.ai-core') as HTMLElement;
        if (coreEl) {
            coreEl.style.setProperty('--deform-x', `${deformX}px`);
            coreEl.style.setProperty('--deform-y', `${deformY}px`);
        }
    }
};


const handleSendMessage = async () => {
    // Внутри начала функции handleSendMessage добавьте сброс деформации:
        if (coreRef.value) {
            const coreEl = coreRef.value.querySelector('.ai-core') as HTMLElement;
            if (coreEl) {
                coreEl.style.setProperty('--deform-x', '0px');
                coreEl.style.setProperty('--deform-y', '0px');
            }
        }

    if (!userMessage.value.trim() || isAiLoading.value) return;

    const currentText = userMessage.value;
    aiError.value = '';
    isAiLoading.value = true;
    userMessage.value = '';
    aiThinkingText.value = '';

    // === ИСПРАВЛЕНИЕ: Сбрасываем заряд сферы прямо здесь ===
    textEnergy.value = 0;              // Сфера возвращается к базовому размеру
    coreOffset.value = { x: 0, y: 0 };  // Сфера центрируется во время размышлений
    coreRotation.value = { x: 0, y: 0 };
    // ======================================================

    // Сбрасываем старые рефы элементов перед рендерингом новых
    nodeRefs.value = [];

    const userIndex = activeNodes.value.length;
    const userCoords = generateNodeCoordinates('user', userIndex);
activeNodes.value.push({
    role: 'user',
    content: currentText,
    x: userCoords.x,
    y: userCoords.y,
    z: userCoords.z, 
    scale: userCoords.scale,
    opacity: userCoords.opacity
});

    await nextTick();
    setTimeout(() => {
    updateNodesPositions();
}, 50); 

    try {
        const aiReply = await sendChatMessage(currentText, chatHistory.value, (chunk) => {
        aiThinkingText.value += chunk;
    });

        chatHistory.value.push({ role: 'user', content: currentText });
        chatHistory.value.push({ role: 'assistant', content: aiReply });

        const aiIndex = activeNodes.value.length;
        const aiCoords = generateNodeCoordinates('assistant', aiIndex);
        activeNodes.value.push({
    role: 'assistant',
    content: aiReply,
    x: aiCoords.x,
    y: aiCoords.y,
    z: aiCoords.z, 
    scale: aiCoords.scale,
    opacity: aiCoords.opacity
});

        await nextTick();
        setTimeout(() => {
    updateNodesPositions();
}, 50);

    } catch (err: any) {
        aiError.value = err.message || 'Сбой канала связи с ИИ';
        activeNodes.value.pop();
    } finally {
        isAiLoading.value = false;
    }
};

// 2. Метод отклика на ввод текста
const handleTypingResponse = () => {
    const length = userMessage.value.length;
    
    // Рассчитываем энергию на основе длины строки (максимум при 40 символах)
    // Ограничиваем значение жестко от 0 до 1
    textEnergy.value = Math.min(length / 90, 1);
};

// Функция начала перетаскивания
const startDrag = (event: MouseEvent, index: number) => {
    const node = activeNodes.value[index];
    if (!node) return;
    
    draggedNodeIndex.value = index;
    isDragging.value = true;
    
    // Считаем смещение от курсора до позиции ноды (в экранных координатах)
    const nodeEl = nodeRefs.value[index];
    if (nodeEl) {
        const rect = nodeEl.getBoundingClientRect();
        dragOffset.value = {
            x: event.clientX - (rect.left + rect.width / 2),
            y: event.clientY - (rect.top + rect.height / 2)
        };
    }
    
    document.addEventListener('mousemove', onDrag);
    document.addEventListener('mouseup', stopDrag);
    event.preventDefault();
};

// Функция перемещения
const onDrag = (event: MouseEvent) => {
    if (draggedNodeIndex.value === null || !isDragging.value) return;
    
    const node = activeNodes.value[draggedNodeIndex.value];
    if (!node) return;
    
    // Обновляем X и Y в 3D-координатах
    node.x = event.clientX - window.innerWidth / 2 - dragOffset.value.x;
    node.y = event.clientY - window.innerHeight / 2 - dragOffset.value.y;
};

// Функция окончания перетаскивания
const stopDrag = () => {
    draggedNodeIndex.value = null;
    isDragging.value = false;
    
    // Удаляем слушатели
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', stopDrag);
};

// Функция обработки скролла
const handleWheel = (event: WheelEvent) => {
    // Изменили направление: скролл мыши вниз (deltaY > 0) двигает ленту вверх (увеличивает scrollOffset)
    scrollOffset.value = Math.max(0, scrollOffset.value + event.deltaY * 0.6);
    updateNodesPositions();
};

// Обновляем позиции всех нод: две колонки + фиксированный шаг + затухание сверху
const updateNodesPositions = () => {
    const gap = 24; // Фиксированный вертикальный отступ между карточками
    const innerHeight = window.innerHeight;
    const innerWidth = window.innerWidth;
    
    // Смещение колонок от центра экрана (в пикселях)
    // Карточка пользователя будет смещена влево на 240px, а бота — вправо на 240px
    const xOffset = Math.min(240, innerWidth * 0.18); 

    // Точка старта: чуть выше окна ввода (высота инпута ~70px + запас)
    const bottomBase = innerHeight - 190; 

    // Считаем высоты элементов динамически
    const nodeHeights = activeNodes.value.map((_, i) => {
        const el = nodeRefs.value[i];
        return el ? el.offsetHeight : 90; // 90px — дефолт, если элемент еще не отрендерился
    });

    // Расчет полной высоты всей ленты сообщений
    let totalChainHeight = 0;
    nodeHeights.forEach((h, i) => {
        totalChainHeight += h;
        if (i < activeNodes.value.length - 1) totalChainHeight += gap;
    });

    // Ограничиваем скролл, чтобы лента не улетала в бесконечность
    scrollOffset.value = Math.max(0, Math.min(totalChainHeight, scrollOffset.value));

    // Текущий указатель Y. Лента строится СНИЗУ ВВЕРХ (от новых к старым)
    let currentY = bottomBase + scrollOffset.value;

    // Проходим по сообщениям от самых НОВЫХ (в конце массива) к самым СТАРЫМ (в начале)
    for (let i = activeNodes.value.length - 1; i >= 0; i--) {
        const node = activeNodes.value[i];
        if (!node) continue;

        const h = nodeHeights[i] ?? 90;

        // Позиционируем верхнюю границу карточки относительно текущего Y
        const yPosition = currentY - h;

        // --- ЛОГИКА УМЕНЬШЕНИЯ И БЛЕКЛОСТИ У ВЕРХНЕГО КРАЯ ---
        // Порог, выше которого карточка начинает исчезать (верхние 35% экрана)
        const fadeZoneTop = innerHeight * 0.35; 
        
        let opacity = 1;
        let scale = 1;
        let z = 0;

        if (yPosition < fadeZoneTop) {
            // Вычисляем, насколько глубоко карточка зашла за верхний порог
            const overflow = fadeZoneTop - yPosition;
            const fadeProgress = Math.min(overflow / 400, 1); // 400px — дистанция полного затухания

            opacity = Math.max(0.07, 1 - fadeProgress * 0.9); // Становятся блеклыми (до 7% на заднем фоне)
            scale = Math.max(0.75, 1 - fadeProgress * 0.25);  // Уменьшаются до 75%
            z = -fadeProgress * 150;                         // Уходят вглубь по оси Z
        }

        // --- ПРИМЕНЕНИЕ КООРДИНАТ ДЛЯ ДВУХ РЯДОВ ---
        // Если это пользователь — двигаем влево (-), если бот — вправо (+)
        if (node.role === 'user') {
            node.x = -xOffset;
        } else {
            node.x = xOffset;
        }

        // Переводим Y в относительные координаты от центра экрана
        node.y = yPosition + h / 2 - innerHeight / 2;
        node.z = z;
        node.scale = scale;
        node.opacity = opacity;

        // Сдвигаем указатель Y вверх для следующего (более старого) сообщения
        currentY = yPosition - gap;
    }
};



</script>

<style scoped>
/* ============================================================
   ГЛАВНЫЙ ЭКРАН AI-КОМНАТЫ
   ============================================================ */
.ai-room-page {
    width: 100%;
    height: 100vh;
    background: #0d0d0d;
    position: relative;
    overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* ============================================================
   ЦЕНТРАЛЬНАЯ НЕОНОВАЯ СФЕРА ИИ (ЯДРО)
   ============================================================ */
.ai-core-container {
    position: absolute;
    top: calc(50% - 110px);
    left: 50%;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    transform-style: preserve-3d;
    transition: transform 0.25s cubic-bezier(0.25, 0.8, 0.25, 1); 
}

.ai-core-orbit {
    width: 120px;
    height: 120px;
    display: flex;
    align-items: center;
    justify-content: center;
    animation: coreDeepFloat 6s ease-in-out infinite alternate;
}

.ai-core {
    width: 100px;
    height: 100px;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: scale(calc(1 + var(--text-energy) * 0.8)); 
    filter: saturate(calc(1 + var(--text-energy) * 0.8));   
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), filter 0.3s ease-out;
    animation: liquidEnergy calc(8s - var(--text-energy) * 5s) ease-in-out infinite alternate,
               deepGlowPulse 4s ease-in-out infinite alternate;
    will-change: border-radius, box-shadow, transform;
}

.core-nucleus {
    position: absolute;
    inset: 30px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 0 20px #ffffff,
                0 0 40px rgba(0, 242, 254, 0.8),
                inset 0 0 10px rgba(0, 242, 254, 0.5);
    z-index: 4;

    transition: background-color 0.8s ease-in-out, box-shadow 0.8s ease-in-out;
}

.core-plasma-1 {
    position: absolute;
    inset: -5px;
    border-radius: 43% 57% 41% 59% / 57% 45% 55% 43%;
    background: radial-gradient(circle at 30% 30%, rgba(0, 242, 254, 0.35), transparent 70%);
    border: 2px solid rgba(0, 242, 254, 0.6);
    box-shadow: 0 0 30px rgba(0, 242, 254, 0.3), inset 0 0 20px rgba(0, 242, 254, 0.4);
    mix-blend-mode: screen;
    animation: liquidRotate 14s linear infinite;
    transform: translate(calc(var(--deform-x, 0px) * 0.6), calc(var(--deform-y, 0px) * 0.6));
    transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);

    transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1),
                background-color 0.8s ease-in-out,
                border-color 0.8s ease-in-out,
                box-shadow 0.8s ease-in-out;
}

.core-plasma-2 {
    position: absolute;
    inset: -2px;
    border-radius: 53% 47% 61% 39% / 47% 55% 45% 53%;
    background: radial-gradient(circle at 70% 60%, rgba(255, 255, 255, 0.15), transparent 60%);
    border: 1.5px solid rgba(240, 252, 253, 0.3);
    box-shadow: 0 0 20px rgba(255, 255, 255, 0.1), inset 0 0 15px rgba(255, 255, 255, 0.15);
    mix-blend-mode: screen;
    animation: liquidRotateRev 10s linear infinite;
    transform: translate(calc(var(--deform-x, 0px) * -0.3), calc(var(--deform-y, 0px) * -0.3));
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);

    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1),
                background-color 0.8s ease-in-out,
                border-color 0.8s ease-in-out,
                box-shadow 0.8s ease-in-out;
}

.core-plasma-3 {
    position: absolute;
    top: -120px;
    left: -120px;
    right: -120px;
    bottom: -120px;
    border-radius: 50%;
    background: radial-gradient(circle at center, rgba(0, 242, 254, 0.5) 0%, rgba(0, 242, 254, 0.15) 40%, transparent 70%);
    filter: blur(55px);
    mix-blend-mode: screen;
    z-index: 1;
    pointer-events: none;
    animation: liquidRotate 35s linear infinite, auraPulse 5s ease-in-out infinite alternate;
    transform: translate(calc(var(--deform-x, 0px) * 1.4), calc(var(--deform-y, 0px) * 1.4));
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);

    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1),
                filter 0.8s ease-in-out,
                background 0.8s ease-in-out;
}

/* ============================================================
   РЕЖИМ РАЗМЫШЛЕНИЙ ИИ (ПЛАТИНОВЫЙ КИБЕР-ГЛЯНЕЦ)
   ============================================================ */
.ai-core.is-thinking {
    animation: coreThinkingPulse 1.4s ease-in-out infinite alternate;
}

/* 1. ГИГАНТСКАЯ ТУМАННОСТЬ: Полностью убираем цвет. Полупрозрачное, глубокое серо-черное марево */
.ai-core.is-thinking .core-plasma-3 {
    animation: liquidRotate 10s linear infinite; 
    filter: blur(90px) brightness(0.7); /* Приглушаем яркость, уводя в тень */
    /* Мягкий монохромный градиент без капли синевы или оранжевого */
    background: radial-gradient(circle at center, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.02) 60%, transparent 85%);
    transition: filter 0.8s ease-in-out, background 0.8s ease-in-out;
}

/* 2. ПЕРВАЯ ПЛАЗМА: Приглушенный стальной контур */
.ai-core.is-thinking .core-plasma-1 {
    animation: liquidRotate 4s linear infinite;
    border-color: rgba(255, 255, 255, 0.25); /* Тонкая, едва заметная белая нить */
    box-shadow: 0 0 25px rgba(255, 255, 255, 0.15), 
                inset 0 0 15px rgba(255, 255, 255, 0.1);
    background: radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.08), transparent 75%);
    transition: border-color 0.8s ease-in-out, box-shadow 0.8s ease-in-out, background-color 0.8s ease-in-out;
}

/* 3. ВТОРАЯ ПЛАЗМА: Мягкие серебристые блики */
.ai-core.is-thinking .core-plasma-2 {
    animation: liquidRotateRev 3s linear infinite;
    border-color: rgba(255, 255, 255, 0.15);
    box-shadow: 0 0 15px rgba(255, 255, 255, 0.1);
    background: transparent; /* Убираем цветные внутренние блики */
    transition: border-color 0.8s ease-in-out, box-shadow 0.8s ease-in-out, background-color 0.8s ease-in-out;
}

/* 4. СЕРДЦЕВИНА: Чистый, мягкий жемчужно-белый свет */
.ai-core.is-thinking .core-nucleus {
    background: #ffffff; /* Идеально чистый белый */
    /* Дорогое матовое белое свечение вокруг ядра, подчеркивающее форму ртути */
    box-shadow: 0 0 25px rgba(255, 255, 255, 0.7),
                0 0 50px rgba(255, 255, 255, 0.2), 
                inset 0 0 10px rgba(255, 255, 255, 0.3);
    transition: background-color 0.8s ease-in-out, box-shadow 0.8s ease-in-out;
}




/* ============================================================
   ПАРЯЩИЕ НОДЫ-ГОЛОГРАММЫ (СООБЩЕНИЯ)
   ============================================================ */
.nodes-space {
    position: absolute;
    inset: 0;
    z-index: 3;
    perspective: 1200px;
    perspective-origin: 50% 50%;
    transform-style: preserve-3d;
}

.ai-node {
    position: absolute;
    width: 320px; 
    pointer-events: auto;
    left: 50%;
    top: 50%;
    transform-style: preserve-3d;
    transform-origin: center center;
    user-select: none;
    -webkit-user-select: none;
    will-change: transform, opacity;
    cursor: grab;
}

.ai-node:active {
    cursor: grabbing;
}

/* Блокировка кликов по блеклым старым карточкам */
.ai-node[style*="opacity: 0.0"], 
.ai-node[style*="opacity: 0.1"] {
    pointer-events: none;
}

.ai-node:not(.is-dragging) {
    transition: transform 0.6s cubic-bezier(0.25, 0.8, 0.25, 1),
                opacity 0.5s ease-out;
}

.ai-node.is-dragging {
    z-index: 100;
}

.ai-node.is-dragging .node-glass {
    transform: scale(1.05);
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(0, 242, 254, 0.3);
}

.node-glass {
    padding: 16px 20px;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-radius: 14px;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
}

/* Уникальные стили для колонок Пользователя и ИИ */
.node-user .node-glass {
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-left: 3px solid rgba(255, 255, 255, 0.4);
    background: rgba(15, 20, 25, 0.75);
    text-align: left;
}

.node-user:hover .node-glass {
    border-color: rgba(255, 255, 255, 0.4);
    border-left-color: rgba(255, 255, 255, 0.8);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4), 0 0 20px rgba(255, 255, 255, 0.08);
}

.node-assistant .node-glass {
    border: 1px solid rgba(0, 242, 254, 0.12);
    border-left: 3px solid rgba(0, 242, 254, 0.6);
    background: rgba(6, 12, 18, 0.75);
    text-align: left;
}

.node-assistant:hover .node-glass {
    border-color: rgba(0, 242, 254, 0.5);
    border-left-color: #00f2fe;
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4), 0 0 25px rgba(0, 242, 254, 0.12);
}

.node-tag {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 1.5px;
    display: block;
    margin-bottom: 8px;
}
.node-user .node-tag { color: rgba(255, 255, 255, 0.35); }
.node-assistant .node-tag { color: rgba(0, 242, 254, 0.6); }

.node-content {
    color: #e2eaf0;
    font-size: 13.5px;
    line-height: 1.5;
    margin: 0;
    word-break: break-word;
}

/* ============================================================
   ТЕРМИНАЛЬНАЯ СТРОКА ВВОДА СООБЩЕНИЙ
   ============================================================ */
.ai-terminal-input-zone {
    position: absolute;
    bottom: 95px; 
    left: 50%;
    transform: translateX(-50%);
    width: 100%;
    max-width: 580px;
    padding: 0 20px;
    z-index: 10;
}

.ai-input-wrapper {
    display: flex;
    background: rgba(6, 9, 10, 0.7);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(0, 242, 254, 0.15);
    border-radius: 30px; 
    padding: 6px 6px 6px 20px;
    align-items: center;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    transition: all 0.4s ease;
}

.ai-input-wrapper:focus-within {
    border-color: rgba(0, 242, 254, 0.5);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(0, 242, 254, 0.12);
}

.ai-terminal-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: #ffffff;
    font-size: 14px;
    padding: 10px 0;
}
.ai-terminal-input::placeholder {
    color: rgba(255, 255, 255, 0.25);
}

.ai-send-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.2), rgba(6, 9, 10, 0.8));
    border: 1px solid rgba(0, 242, 254, 0.3);
    color: #00f2fe;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
}

.ai-send-btn:hover:not(:disabled) {
    background: rgba(0, 242, 254, 0.25);
    box-shadow: 0 0 15px rgba(0, 242, 254, 0.4);
    color: #ffffff;
}
.ai-send-btn:disabled {
    opacity: 0.3;
    cursor: not-allowed;
    border-color: rgba(255, 255, 255, 0.05);
    color: rgba(255, 255, 255, 0.2);
}

.send-icon {
    width: 16px;
    height: 16px;
}

.ai-terminal-error {
    color: #ff6b6b;
    font-size: 12px;
    text-align: center;
    margin-top: 10px;
}

/* ============================================================
   СТАТУС-СТРОКА (МЫСЛИ ИИ)
   ============================================================ */
.ai-core-status {
    font-size: 11px;
    letter-spacing: 2px;
    font-weight: 600;
    text-transform: uppercase;
    text-align: center;
    width: 450px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: rgba(0, 242, 254, 0.5);
    text-shadow: 0 0 8px rgba(0, 242, 254, 0.2);
}

.status-text-wrapper {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
}

.status-text-glow {
    display: inline;
    background: linear-gradient(90deg, #00f2fe 0%, #00f2fe 40%, #ffffff 50%, #00f2fe 60%, #00f2fe 100%);
    background-size: 200% auto;
    background-clip: text;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 0 6px rgba(0, 242, 254, 0.6));
    animation: textShine 4s linear infinite;
    white-space: nowrap;
}
.status-cursor {
    color: #00f2fe;
    -webkit-text-fill-color: #00f2fe;
    text-shadow: 0 0 6px rgba(0, 242, 254, 0.6);
    margin-left: 4px;
    display: inline-block;
    animation: cursorBlinkHardware 0.8s steps(2, start) infinite;
}
/* Анимации статус-строки */
.status-fade-enter-active, .status-fade-leave-active {
    transition: opacity 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}
.status-fade-enter-from, .status-fade-leave-to {
    opacity: 0;
}
/* ============================================================ФОНОВАЯ КИБЕР-ПЫЛЬ============================================================ */
.cyber-dust-container {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    overflow: hidden;
}
.dust-particle {
    position: absolute;
    bottom: -10px;
    background: #00f2fe;
    border-radius: 50%;
    opacity: 0.2;
    box-shadow: 0 0 6px #00f2fe;
    animation: riseIntoSpace 
    linear infinite;
}
/* Динамическое усиление яркости лазерных нитей */
.ai-room-page:has(.is-thinking) .line-assistant {
    stroke: rgba(0, 242, 254, 0.9);
    filter: drop-shadow(0 0 8px #00f2fe);
    animation: laserPulseFast 0.6s
    linear infinite;
}
/* ============================================================KEYFRAMES (АНИМАЦИИ)============================================================ */
@keyframes coreDeepFloat {
    0% { 
        transform: translateY(12px) translateX(-5px) rotate(-2deg); 
    }
    50% { 
        transform: translateY(-4px) translateX(6px) rotate(1deg); 
    }
    100% { 
        transform: translateY(-18px) translateX(-3px) rotate(3deg); 
    }
}
@keyframes liquidEnergy {
    0% { 
        border-radius: 42% 58% 70% 30% / 45% 45% 55% 55%; 
    }
    33% { 
        border-radius: 70% 30% 52% 48% / 60% 40% 60% 40%; 
    }
    66% { 
        border-radius: 50% 50% 34% 66% / 40% 60% 40% 60%; 
    }
    100% { 
        border-radius: 42% 58% 70% 30% / 45% 45% 55% 55%; 
    }
}
@keyframes deepGlowPulse {
    0% { 
        box-shadow: 0 0 30px rgba(0, 242, 254, 0.15), 0 0 60px rgba(0, 242, 254, 0.05); 
    }
    100% { 
        box-shadow: 0 0 50px rgba(0, 242, 254, 0.35), 0 0 100px rgba(0, 242, 254, 0.15), inset 0 0 15px rgba(255, 255, 255, 0.05); 
    }
}
@keyframes coreThinkingPulse {
    0% { 
        transform: scale(0.93); filter: saturate(1.2); 
    }
    100% { 
        transform: scale(1.05); filter: saturate(1.5); 
    }
}
@keyframes auraPulse {
    0% { 
        opacity: 0.3; 
    }
    100% { 
        opacity: 0.8; 
    }
}
@keyframes liquidRotate { 
    100% { 
        transform: rotate(360deg); 
    } 
}
@keyframes liquidRotateRev { 
    100% { 
        transform: rotate(-360deg); 
    } 
}
@keyframes riseIntoSpace {
    0% { 
        transform: translateY(0) scale(1); 
        opacity: 0; 
    }
    20% { 
        opacity: 0.4; 
    }
    80% { 
        opacity: 0.2; 
    }
    100% { 
        transform: translateY(-105vh) scale(0.3); 
        opacity: 0; 
    }
}
@keyframes laserPulseFast {
    0% { 
        stroke-dashoffset: 0; 
    }
    100% { 
        stroke-dashoffset: -12; 
    }
}
@keyframes cursorBlinkHardware {
    0%, 100% { 
        opacity: 1; 
    }
    50% { 
        opacity: 0; 
    }
}
@keyframes textShine {
    0% { 
        background-position: 0% 50%; 
    }
    100% { 
        background-position: 200% 50%; 
    }
}
</style>