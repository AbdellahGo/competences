<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Dashboard from './components/Dashboard.vue'
import FormulaireRealisation from './components/FormulaireRealisation.vue'
import ProfilForm from './components/ProfilForm.vue'

const page = ref(window.location.hash === '#realisations' ? 'realisations' : 'dashboard')

const updatePage = () => {
  page.value = window.location.hash === '#realisations' ? 'realisations' : 'dashboard'
}

onMounted(() => window.addEventListener('hashchange', updatePage))
onBeforeUnmount(() => window.removeEventListener('hashchange', updatePage))
</script>

<template>
  <Dashboard v-if="page === 'dashboard'" />
  <FormulaireRealisation v-else-if="page === 'realisations'" />

  <!-- Ethan - Test de fonctionnalité -->
  <main v-else-if="page === 'profil'">
    <ProfilForm :idUtilisateur="1" />
  </main>
  <!-- Ethan - Fin de Test de fonctionnalité -->
</template>