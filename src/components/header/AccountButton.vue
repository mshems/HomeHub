<script setup lang="ts">
import { useRouter } from 'vue-router'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useAuth } from '@/composables/auth'

import HeaderIcon from './HeaderIcon.vue'

const router = useRouter()

const { logout, signedOut, user } = useAuth()
const onLogOut = () => {
  logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <template v-if="signedOut">
    <Button variant="ghost" size="icon" as-child>
      <RouterLink :to="{ name: 'login' }" aria-label="Log in">
        <HeaderIcon name="log-in" />
      </RouterLink>
    </Button>
  </template>
  <template v-else>
    <Popover>
      <PopoverTrigger as-child>
        <Button variant="ghost" size="icon" aria-label="Account">
          <HeaderIcon name="user" />
        </Button>
      </PopoverTrigger>
      <PopoverContent class="mx-8 border-none">
        <div class="flex flex-col gap-3">
          <div class="flex items-center gap-3">
            <Avatar size="base" class="bg-primary">
              <AvatarFallback>
                <HeaderIcon name="user" class="text-primary-foreground" />
              </AvatarFallback>
            </Avatar>
            <div>
              <div>
                {{ user?.name }}
              </div>
              <div class="text-muted-foreground text-sm">
                {{ user?.email }}
              </div>
            </div>
          </div>
          <div class="flex justify-center">
            <Button variant="destructive" size="sm" @click="onLogOut">Log out</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  </template>
</template>
