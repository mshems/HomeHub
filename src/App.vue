<script setup lang="ts">
import GlobalHeader from './components/header/GlobalHeader.vue'
import StatusMessage from './components/layout/StatusMessage.vue'
</script>

<template>
  <header>
    <GlobalHeader />
  </header>
  <main>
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
