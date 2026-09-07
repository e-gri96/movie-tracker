<template>
    <!-- Добавили слушатель движения мыши @mousemove -->
    <div class="ai-room-page" @mousemove="handleMouseMove">
        <!-- ФОНОВЫЕ ПАРЯЩИЕ ЦИФРОВЫЕ ЧАСТИЦЫ -->
        <div class="cyber-dust-container">
            <span v-for="n in 18" :key="n" class="dust-particle" :style="getRandomDustStyle(n)" />
        </div>

        <!-- КАНВАС ДЛЯ НЕОНОВЫХ СВЯЗЕЙ -->
        <svg class="ai-connections-svg">
            <line 
                v-for="(line, index) in connectionLines" 
                :key="index"
                :x1="line.x1" 
                :y1="line.y1" 
                :x2="line.x2" 
                :y2="line.y2"
                :class="line.role === 'user' ? 'line-user' : 'line-assistant'"
            />
        </svg>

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
        <div class="nodes-space">
            <div 
                v-for="(node, index) in activeNodes" 
                :key="index"
                ref="nodeRefs"
                class="ai-node"
                :class="node.role === 'user' ? 'node-user' : 'node-assistant'"
                :style="{ top: node.y + 'px', left: node.x + 'px' }"
            >
                <div class="node-glass">
                    <span class="node-tag">{{ node.role === 'user' ? 'YOU' : 'AI_ASSISTANT' }}</span>
                    <p class="node-content">{{ node.content }}</p>
                </div>
                <div class="node-anchor" />
            </div>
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
}
const activeNodes = ref<LiveNode[]>([]);

// Новые интерфейсы и рефы для лазерных нитей
interface ConnectionLine {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    role: 'user' | 'assistant';
}
const connectionLines = ref<ConnectionLine[]>([]);

const coreRef = ref<HTMLElement | null>(null);
const nodeRefs = ref<HTMLElement[]>([]);

let animationFrameId: number;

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

// Расчет координат нитей между ядром и нодами
const updateLines = () => {
    if (!coreRef.value || nodeRefs.value.length === 0) {
        connectionLines.value = [];
        return;
    }

    // Находим точный центр сферы ИИ на экране
    const coreRect = coreRef.value.getBoundingClientRect();
    const coreX = coreRect.left + coreRect.width / 2;
    const coreY = coreRect.top + 60; // 60px — это половина высоты орбиты сферы

    const lines: ConnectionLine[] = [];

    // Высчитываем координаты для каждой ноды с учетом их текущего положения (и анимации парения)
    nodeRefs.value.forEach((nodeEl, index) => {
        const nodeData = activeNodes.value[index];
        if (!nodeEl || !nodeData) return;

        const nodeRect = nodeEl.getBoundingClientRect();
        
        // Нить тянется к центру края ноды (правому для юзера, левому для ИИ)
        const nodeX = nodeData.role === 'user' ? nodeRect.right : nodeRect.left;
        const nodeY = nodeRect.top + nodeRect.height / 2;

        lines.push({
            x1: coreX,
            y1: coreY,
            x2: nodeX,
            y2: nodeY,
            role: nodeData.role
        });
    });

    connectionLines.value = lines;
};

// Цикл анимации, чтобы нити плавно двигались в такт покачиванию нод
const startLineTicker = () => {
    updateLines();
    animationFrameId = requestAnimationFrame(startLineTicker);
};

onMounted(() => {
    startLineTicker();
    startStatusTicker();
    window.addEventListener('resize', updateLines);
});

onUnmounted(() => {
    cancelAnimationFrame(animationFrameId);
    clearInterval(statusIntervalId);
    window.removeEventListener('resize', updateLines);
});

const generateNodeCoordinates = (role: 'user' | 'assistant') => {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2 - 50;
    
    const angle = role === 'user' 
        ? (Math.random() * (Math.PI * 0.8)) + Math.PI * 0.6 // Смещено строго влево
        : (Math.random() * (Math.PI * 0.8)) - Math.PI * 0.4; // Смещено строго вправо

    const radius = 220 + Math.random() * 120;

    return {
        x: centerX + Math.cos(angle) * radius - 130,
        y: centerY + Math.sin(angle) * radius - 50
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

    const userCoords = generateNodeCoordinates('user');
    activeNodes.value.push({
        role: 'user',
        content: currentText,
        x: userCoords.x,
        y: userCoords.y
    });

    await nextTick();

    try {
        const aiReply = await sendChatMessage(currentText, chatHistory.value, (chunk) => {
        aiThinkingText.value += chunk;
    });

        chatHistory.value.push({ role: 'user', content: currentText });
        chatHistory.value.push({ role: 'assistant', content: aiReply });

        const aiCoords = generateNodeCoordinates('assistant');
        activeNodes.value.push({
            role: 'assistant',
            content: aiReply,
            x: aiCoords.x,
            y: aiCoords.y
        });

        await nextTick();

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

/* Сетка лазерных/неоновых связей на фоне */
.ai-connections-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 2;
    pointer-events: none;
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
    /* Плавность слежения за курсором */
    transition: transform 0.25s cubic-bezier(0.25, 0.8, 0.25, 1); 
}

/* Контейнер для орбитального дыхания ядра */
.ai-core-orbit {
    width: 120px;
    height: 120px;
    display: flex;
    align-items: center;
    justify-content: center;
    
    /* ИСПРАВЛЕНИЕ: Перенесли сюда анимацию и сделали её намного заметнее */
    animation: coreDeepFloat 6s ease-in-out infinite alternate;
}

/* ============================================================
   НОВАЯ АНИМАЦИЯ ГЛУБОКОГО ПАРАЛЛАКС-ПАРЕНИЯ ЯДРА ИИ
   ============================================================ */
@keyframes coreDeepFloat {
    0% {
        /* В начальной точке сфера чуть опущена и наклонена влево */
        transform: translateY(12px) translateX(-5px) rotate(-2deg);
    }
    50% {
        /* В середине траектории делает изящную петлю вправо */
        transform: translateY(-4px) translateX(6px) rotate(1deg);
    }
    100% {
        /* В верхней точке поднимается на 18px выше базы и наклоняется вправо */
        transform: translateY(-18px) translateX(-3px) rotate(3deg);
    }
}

/* ============================================================
   ОБНОВЛЕННАЯ СВЕРХЖИВАЯ НЕОНОВАЯ СФЕРА ИИ
   ============================================================ */
.ai-core {
    width: 100px;
    height: 100px;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    
    /* ИСПРАВЛЕНО: Увеличили коэффициент до 0.8! 
       На пике (на 120-м символе) ядро разрастается на 80%, захватывая центр экрана */
    transform: scale(calc(1 + var(--text-energy) * 0.8)); 
    filter: saturate(calc(1 + var(--text-energy) * 0.8));   
    
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), 
                filter 0.3s ease-out;
    
    animation: liquidEnergy calc(8s - var(--text-energy) * 5s) ease-in-out infinite alternate,
               deepGlowPulse 4s ease-in-out infinite alternate;
    will-change: border-radius, box-shadow, transform;
}

/* Настраиваем гигантскую туманность на экстремальное расширение */
.core-plasma-3 {
    /* ... ваши существующие свойства top, left, background, filter, animation остаются прежними ... */
    
    /* ИСПРАВЛЕНО: Коэффициент увеличен до 0.3 -> 0.5. 
       Огромное газовое облако раздувается на 50% в такт буквам, создавая мощный Sci-Fi ореол */
    transform: translate(calc(var(--deform-x, 0px) * 1.4), calc(var(--deform-y, 0px) * 1.4)) 
               scale(calc(1 + var(--text-energy) * 0.5));
               
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
}

/* Белое раскаленное ядро (Core) */
.core-nucleus {
    position: absolute;
    inset: 30px;
    border-radius: 50%;
    background: #ffffff;
    /* Экстремально яркое внутреннее и внешнее белое свечение */
    box-shadow: 0 0 20px #ffffff,
                0 0 40px rgba(0, 242, 254, 0.8),
                inset 0 0 10px rgba(0, 242, 254, 0.5);
    z-index: 4;
}

/* Первое плазменное облако (Бирюзовый неон) */
.core-plasma-1 {
    position: absolute;
    inset: -5px;
    border-radius: 43% 57% 41% 59% / 57% 45% 55% 43%;
    background: radial-gradient(circle at 30% 30%, rgba(0, 242, 254, 0.35), transparent 70%);
    border: 2px solid rgba(0, 242, 254, 0.6);
    box-shadow: 0 0 30px rgba(0, 242, 254, 0.3), inset 0 0 20px rgba(0, 242, 254, 0.4);
    mix-blend-mode: screen;
    
    /* МОДИФИКАЦИЯ: Слой вращается и одновременно вытягивается за мышкой за счет переменных --deform */
    animation: liquidRotate 14s linear infinite;
    transform: translate(calc(var(--deform-x, 0px) * 0.6), calc(var(--deform-y, 0px) * 0.6));
    transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}

/* Второе плазменное облако (Холодный белый глянец) */
.core-plasma-2 {
    position: absolute;
    inset: -2px;
    border-radius: 53% 47% 61% 39% / 47% 55% 45% 53%;
    background: radial-gradient(circle at 70% 60%, rgba(255, 255, 255, 0.15), transparent 60%);
    border: 1.5px solid rgba(240, 252, 253, 0.3);
    box-shadow: 0 0 20px rgba(255, 255, 255, 0.1), inset 0 0 15px rgba(255, 255, 255, 0.15);
    mix-blend-mode: screen;
    
    /* МОДИФИКАЦИЯ: Этот слой смещается чуть медленнее (умножаем на 0.3) в противоположную сторону, создавая 3D-объем жидкости */
    animation: liquidRotateRev 10s linear infinite;
    transform: translate(calc(var(--deform-x, 0px) * -0.3), calc(var(--deform-y, 0px) * -0.3));
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
}

/* ============================================================
   ГИГАНТСКАЯ НЕОНОВАЯ ТУМАННОСТЬ ИИ (РАЗДУТЫЙ СЛОЙ)
   ============================================================ */
.core-plasma-3 {
    position: absolute;
    /* Увеличили вынос со всех сторон до -120px (диаметр облака ~360px) */
    top: -120px;
    left: -120px;
    right: -120px;
    bottom: -120px;
    border-radius: 50%;
    
    /* Делаем градиент очень мягким: плотное ядро в центре и ленивое рассеивание к краям */
    background: radial-gradient(circle at center, rgba(0, 242, 254, 0.5) 0%, rgba(0, 242, 254, 0.15) 40%, transparent 70%);
    
    /* Увеличили блюр до 55px для создания идеального газового марева */
    filter: blur(55px);
    mix-blend-mode: screen;
    z-index: 1;
    pointer-events: none;
    
    /* Медленное, медитативное вращение туманности */
    animation: liquidRotate 35s linear infinite,
               auraPulse 5s ease-in-out infinite alternate;
               
    /* ИСПРАВЛЕНИЕ: Множитель 1.4 заставляет гигантское облако смещаться дальше, 
       создавая ошеломительный эффект объема в 3D */
    transform: translate(calc(var(--deform-x, 0px) * 1.4), calc(var(--deform-y, 0px) * 1.4));
    transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
}

/* Режим размышлений для гигантской туманности */
.ai-core.is-thinking .core-plasma-3 {
    animation: liquidRotate 6s linear infinite;
    /* При думе туманность становится раскаленной и увеличивает плотность */
    filter: blur(65px) brightness(1.5);
    background: radial-gradient(circle at center, rgba(0, 242, 254, 0.7) 0%, rgba(0, 242, 254, 0.2) 50%, transparent 75%);
}


/* ============================================================
   УПРОЩЕННОЕ И БЕЗОПАСНОЕ ДЫХАНИЕ АУРЫ (БЕЗ КОНФЛИКТОВ С МЫШЬЮ)
   ============================================================ */
@keyframes auraPulse {
    0% {
        /* Меняем ТОЛЬКО прозрачность, не трогая transform мышки */
        opacity: 0.3;
    }
    100% {
        opacity: 0.8;
    }
}



/* ============================================================
   РЕЖИМ ПЕРЕГРУЗКИ: ИИ ДУМАЕТ (is-thinking)
   ============================================================ */
.ai-core.is-thinking {
    /* Сфера сжимается от напряжения и пульсирует гораздо агрессивнее */
    animation: coreThinkingPulse 0.8s ease-in-out infinite alternate;
}

.ai-core.is-thinking .core-plasma-1 {
    animation: liquidRotate 2s linear infinite;
    border-color: #00f2fe;
    box-shadow: 0 0 40px #00f2fe,
                inset 0 0 25px #00f2fe;
    background: radial-gradient(circle at 30% 30%, rgba(0, 242, 254, 0.6), transparent 70%);
}

.ai-core.is-thinking .core-plasma-2 {
    animation: liquidRotateRev 1.5s linear infinite;
    border-color: #ffffff;
    box-shadow: 0 0 25px rgba(255, 255, 255, 0.5);
}

/* ============================================================
   НОВЫЕ КИНЕТИЧЕСКИЕ АНИМАЦИИ ДЛЯ ЖИДКОЙ СФЕРЫ
   ============================================================ */
/* Эффект перекатывания ртути за счет постоянной плавной смены border-radius */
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

/* Мягкое, глубокое дыхание неонового тумана вокруг ядра */
@keyframes deepGlowPulse {
    0% {
        box-shadow: 0 0 30px rgba(0, 242, 254, 0.15),
                    0 0 60px rgba(0, 242, 254, 0.05);
    }
    100% {
        box-shadow: 0 0 50px rgba(0, 242, 254, 0.35),
                    0 0 100px rgba(0, 242, 254, 0.15),
                    inset 0 0 15px rgba(255, 255, 255, 0.05);
    }
}

/* Медленное вращение слоев плазмы по часовой стрелке */
@keyframes liquidRotate {
    100% { transform: rotate(360deg); }
}

/* Вращение слоев плазмы против часовой стрелки */
@keyframes liquidRotateRev {
    100% { transform: rotate(-360deg); }
}

/* Ускоренная пульсация сжатия при размышлении */
@keyframes coreThinkingPulse {
    0% { transform: scale(0.93); filter: saturate(1.2); }
    100% { transform: scale(1.05); filter: saturate(1.5); }
}


/* Статус-текст под сферой */
.ai-core-status {
    color: rgba(0, 242, 254, 0.5);
    font-size: 11px;
    letter-spacing: 2px;
    font-weight: 600;
    text-shadow: 0 0 8px rgba(0, 242, 254, 0.2);
}

/* ============================================================
   ПАРЯЩИЕ НОДЫ-ГОЛОГРАММЫ (СООБЩЕНИЯ)
   ============================================================ */
.nodes-space {
    position: absolute;
    inset: 0;
    z-index: 3;
}

.ai-node {
    position: absolute;
    width: 260px;
    pointer-events: auto;
    /* Каждая нода лениво покачивается в невесомости */
    animation: floatInSpace 8s ease-in-out infinite alternate;
}

/* Смещаем анимацию покачивания у ИИ, чтобы они не качались синхронно */
.node-assistant {
    animation-delay: -3s;
}

.node-glass {
    padding: 16px 20px;
    background: rgba(6, 9, 10, 0.5);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-radius: 14px;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
}

/* Разделение стилей: Нода Пользователя (Белый неон) */
.node-user .node-glass {
    border: 1px solid rgba(255, 255, 255, 0.1);
}
.node-user:hover .node-glass {
    border-color: rgba(255, 255, 255, 0.4);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4), 0 0 20px rgba(255, 255, 255, 0.08);
}

/* Разделение стилей: Нода ИИ (Бирюзовый неон) */
.node-assistant .node-glass {
    border: 1px solid rgba(0, 242, 254, 0.12);
}
.node-assistant:hover .node-glass {
    border-color: rgba(0, 242, 254, 0.5);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4), 0 0 25px rgba(0, 242, 254, 0.12);
}

/* Текстовые метки внутри ноды */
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
    bottom: 95px; /* Размещается строго над нашим таскбаром */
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
    border-radius: 30px; /* Круглый терминальный вид */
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

/* Круглая кнопка отправки */
.ai-send-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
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
   KEYFRAMES ДЛЯ АНИМАЦИЙ СФЕРЫ И НЕВЕСОМОСТИ
   ============================================================ */
@keyframes corePulse {
    0% { box-shadow: 0 0 30px rgba(0, 242, 254, 0.15); border-color: rgba(0, 242, 254, 0.3); }
    100% { box-shadow: 0 0 45px rgba(0, 242, 254, 0.35); border-color: rgba(240, 252, 253, 0.5); }
}

@keyframes coreThinkingPulse {
    0% { transform: scale(1); }
    100% { transform: scale(1.08); }
}

@keyframes rotateCore {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}

@keyframes rotateCoreRev {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(-360deg); }
}

/* Ленивое парение нод в 2D пространстве */
@keyframes floatInSpace {
    0% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-10px) rotate(0.5deg); }
    100% { transform: translateY(5px) rotate(-0.5deg); }
}

/* ============================================================
   СТИЛИ ЛАЗЕРНЫХ НИТЕЙ СВЯЗИ
   ============================================================ */
.ai-connections-svg line {
    stroke-width: 1px;
    /* Плавное появление нити при материализации ноды */
    transition: opacity 0.5s ease; 
}

/* Нить к пользователю (Холодный белый неон) */
.line-user {
    stroke: rgba(255, 255, 255, 0.25);
    filter: drop-shadow(0 0 3px rgba(255, 255, 255, 0.4));
}

/* Нить к ИИ (Яркий бирюзовый неон) */
.line-assistant {
    stroke: rgba(0, 242, 254, 0.35);
    filter: drop-shadow(0 0 4px rgba(0, 242, 254, 0.6));
    /* Эффект бегущего импульса по нити ИИ */
    stroke-dasharray: 4 8;
    animation: laserPulse 1.5s linear infinite;
}

@keyframes laserPulse {
    0% { stroke-dashoffset: 0; }
    100% { stroke-dashoffset: -24; }
}

/* ============================================================
   ФОНОВАЯ КИБЕР-ПЫЛЬ (АНАЛОГ ЗВЕЗДНОГО НЕБА В НЕОНЕ)
   ============================================================ */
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
    animation: riseIntoSpace linear infinite;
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

/* Динамическое усиление яркости лазерных нитей при размышлении ИИ */
.ai-room-page:has(.is-thinking) .line-assistant {
    stroke: rgba(0, 242, 254, 0.9);
    filter: drop-shadow(0 0 8px #00f2fe);
    animation: laserPulseFast 0.6s linear infinite;
}

@keyframes laserPulseFast {
    0% { stroke-dashoffset: 0; }
    100% { stroke-dashoffset: -12; }
}

/* СТАСТУС-СТРОКА (МЫСЛИ ИИ) */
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
}

/* Общая обертка для текста и курсора, чтобы они были в одну линию */
.status-text-wrapper {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    max-width: 100%;
}

/* ЭФФЕКТ БЕГУЩЕЙ СВЕТОВОЙ ВОЛНЫ ПО ТЕКСТУ */
.status-text-glow {
 display: inline;
    background: linear-gradient(
        90deg, 
        #00f2fe 0%, 
        #00f2fe 40%, 
        #ffffff 50%, 
        #00f2fe 60%, 
        #00f2fe 100%
    );
    background-size: 200% auto;
    background-clip: text;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 0 6px rgba(0, 242, 254, 0.6));
    animation: textShine 4s linear infinite;

    white-space: nowrap; 
}

/* ЖИВОЙ КУРСОР (ПРИЛИПАЕТ К ТЕКСТУ И МИГАЕТ ЧЕРЕЗ OPACITY) */
.status-cursor {
    color: #00f2fe;
    -webkit-text-fill-color: #00f2fe; /* Перебиваем прозрачность градиента */
    text-shadow: 0 0 6px rgba(0, 242, 254, 0.6);
    margin-left: 4px;
    display: inline-block;
    /* steps(2) делает мигание резким, "компьютерным", без плавного затухания */
    animation: cursorBlinkHardware 0.8s steps(2, start) infinite;
}

/* НАДЕЖНАЯ АНИМАЦИЯ МИГАНИЯ */
@keyframes cursorBlinkHardware {
    0%, 100% { opacity: 1; }
    50% { opacity: 0; }
}

/* ПЛАВНОЕ ИСЧЕЗНОВЕНИЕ И ПОЯВЛЕНИЕ ВСЕГО БЛОКА С ТЕКСТОМ И КУРСОРOM */
.status-fade-enter-active,
.status-fade-leave-active {
    transition: opacity 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}
.status-fade-enter-from,
.status-fade-leave-to {
    opacity: 0;
}


</style>
