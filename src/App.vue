<script setup lang="ts">
import GlobalHeader from './components/header/GlobalHeader.vue'
import StatusMessage from './components/layout/StatusMessage.vue'
</script>

<template>
  <header>
    <GlobalHeader />
  </header>
  <!-- Keeps off-screen swipe transitions from widening the page, which zooms out mobile browsers -->
  <main class="overflow-x-clip">
    <Suspense>
      <template #default>
        <RouterView v-slot="{ Component, route }">
          <component
            :is="Component"
            :key="route.name === 'transaction-detail' ? route.fullPath : undefined"
          />
        </RouterView>
      </template>
      <template #fallback>
        <StatusMessage kind="loading">Loading...</StatusMessage>
      </template>
    </Suspense>
  </main>
</template>
