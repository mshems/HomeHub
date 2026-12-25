<script setup lang="ts">
import GlobalHeader from './components/header/GlobalHeader.vue'
</script>

<template>
  <header>
    <GlobalHeader />
  </header>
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
      <div>Loading...</div>
    </template>
  </Suspense>
</template>
