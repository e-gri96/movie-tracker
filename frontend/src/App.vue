<!-- App.vue -->
<template>
  <div id="app">
    <CosmicBackground />
    <router-view />
    <OtherPagesNavigation />
    <FeedbackWidget />
  </div>
</template>

<script setup lang="ts">
import CosmicBackground from '@/components/CosmicBackground.vue';
import OtherPagesNavigation from '@/pages/OtherPagesNavigation.vue';
import FeedbackWidget from '@/components/FeedbackWidget.vue';
</script>

<style>
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  background: #0d0d0d;
  overflow-x: hidden;
}

#app {
  width: 100%;
  position: relative;
}
</style>
