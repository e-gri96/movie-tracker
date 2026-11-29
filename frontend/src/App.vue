<!-- App.vue -->
<template>
  <div id="app">
    <CosmicBackground />
    <router-view />
    <OtherPagesNavigation />
  </div>
</template>

<script setup lang="ts">
import CosmicBackground from '@/components/CosmicBackground.vue';
import OtherPagesNavigation from '@/pages/OtherPagesNavigation.vue';
</script>

<style>
/* ГЛОБАЛЬНЫЕ СТИЛИ (Применяются ко всему приложению) */
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100vh;
  background: #0d0d0d; /* Задаем базовый темный фон для всего приложения */
  overflow: hidden;
}

#app {
  width: 100%;
  height: 100vh;
  position: relative;
}
</style>
