<script setup lang="ts">
import { CircleAlert } from 'lucide-vue-next'
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'

import SubmitButton from '@/components/form/SubmitButton.vue'
import Card from '@/components/ui/card/Card.vue'
import CardContent from '@/components/ui/card/CardContent.vue'
import CardHeader from '@/components/ui/card/CardHeader.vue'
import Input from '@/components/ui/input/Input.vue'
import { useAuth } from '@/composables/auth'

const router = useRouter()
const route = useRoute()

const error = ref<string | null>(null)

const email = ref('')
const errorEmail = ref(false)

const password = ref('')
const showPassword = ref(false)
const errorPassword = ref(false)

const { login } = useAuth()
const pending = ref(false)
const onLogin = () => {
  error.value = null
  errorEmail.value = false
  errorPassword.value = false

  if (!email.value) {
    errorEmail.value = true
    return
  }
  if (!password.value) {
    errorPassword.value = true
    return
  }

  pending.value = true
  login(email.value, password.value)
    .then(() => router.replace((route.query.redirect as string | undefined) || '/'))
    .catch((err) => {
      const code = err.code
      switch (code) {
        // Projects that protect emails from being guessed only report the first of these.
        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
          error.value = 'Invalid email or password'
          break
        default:
          error.value = 'Could not log in. Please try again'
      }
    })
    .finally(() => {
      pending.value = false
    })
}
</script>
<template>
  <div class="container flex h-full flex-col items-center justify-center py-8">
    <Card
      v-if="error"
      class="bg-negative text-negative-foreground mb-4 flex items-center gap-2 p-4"
    >
      <CircleAlert />
      {{ error }}
    </Card>
    <Card>
      <CardHeader>
        <h1 class="font-title text-center text-3xl font-semibold">Log in</h1>
      </CardHeader>
      <CardContent>
        <form @submit.prevent="onLogin" class="flex w-full max-w-md flex-col gap-3">
          <Input placeholder="email" aria-label="Email" autocomplete="username" v-model="email" />
          <Input
            placeholder="password"
            aria-label="Password"
            autocomplete="current-password"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
          />
          <SubmitButton :pending="pending">Log In</SubmitButton>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
