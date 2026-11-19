<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Dashboard from './components/Dashboard.vue'
import FormulaireRealisation from './components/FormulaireRealisation.vue'
import ProfilForm from './components/ProfilForm.vue'

const pages = ['dashboard', 'realisations', 'mon-profil']

const lirePage = () => {
  const hash = window.location.hash.replace('#', '')   // "#mon-profil" → "mon-profil"
  return pages.includes(hash) ? hash : 'dashboard'     // page inconnue → dashboard
}

const page = ref(lirePage())

const updatePage = () => {
  page.value = lirePage()
}

onMounted(() => window.addEventListener('hashchange', updatePage))
onBeforeUnmount(() => window.removeEventListener('hashchange', updatePage))
</script>

<template>
  <Dashboard v-if="page === 'dashboard'" />
  <FormulaireRealisation v-else-if="page === 'realisations'" />
<ProfilForm v-else-if="page === 'mon-profil'" :idUtilisateur="1" />
</template>