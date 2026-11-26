<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import IconesSprite from './components/IconesSprite.vue'
import MenuPrincipal from './components/MenuPrincipal.vue'

const route = useRoute()

// Le menu s'affiche sur toutes les pages, sauf sur la page de connexion
const afficherMenu = computed(() => route.name && route.name !== 'login')
</script>

<template>
  <IconesSprite />

  <template v-if="afficherMenu">
    <MenuPrincipal />
    <main class="sc-conteneur sc-page">
      <RouterView />
    </main>
  </template>

  <RouterView v-else />
</template>
