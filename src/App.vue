<script setup lang="ts">
import GlobalHeader from './components/header/GlobalHeader.vue'
import PrimaryNav from './components/header/PrimaryNav.vue'
import StatusMessage from './components/layout/StatusMessage.vue'
</script>

<template>
  <header>
    <GlobalHeader />
  </header>
  <!-- Leaves room for the fixed bottom bar on small screens. -->
  <main class="pb-16 sm:pb-0">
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
  <PrimaryNav placement="bottom" />
</template>
