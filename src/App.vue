<script setup lang="ts">
import GlobalHeader from './components/header/GlobalHeader.vue'
</script>

<template>
  <header>
    <GlobalHeader />
  </header>
  <Suspense>
    <template #default>
      <RouterView />
    </template>
    <template #fallback>
      <div>Loading...</div>
    </template>
  </Suspense>
</template>
