import App from './App.vue'
import './assets/main.css'
import { FIREBASE_API_KEY } from './credentials'
import router from './router'
import '@fontsource-variable/montserrat'
import '@fontsource-variable/noto-sans'
import '@fontsource-variable/roboto-slab'
import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence
} from 'firebase/auth'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { VueFire, VueFireAuthWithDependencies } from 'vuefire'

import { reloadWhenStale } from '@/lib/staleApp'

const firebaseConfig = {
  apiKey: FIREBASE_API_KEY,
  authDomain: 'homebase-c96a6.firebaseapp.com',
  projectId: 'homebase-c96a6',
  storageBucket: 'homebase-c96a6.appspot.com',
  messagingSenderId: '723510981377',
  appId: '1:723510981377:web:c3fa0ef320ee7aeb202100',
  databaseURL: 'https://homebase-c96a6-default-rtdb.firebaseio.com'
}

const firebaseApp = initializeApp(firebaseConfig)

const app = createApp(App)

app.use(createPinia())
app.use(router)
reloadWhenStale(router)
app.use(VueFire, {
  firebaseApp,
  modules: [
    // The defaults of `VueFireAuth`, without its sign-in popups, which the app does not use.
    VueFireAuthWithDependencies({
      dependencies: {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence]
      }
    })
  ]
})
app.mount('#app')
