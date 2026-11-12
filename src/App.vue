<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Dashboard from './components/Dashboard.vue'
import FormulaireRealisation from './components/FormulaireRealisation.vue'
import Login from './pages/Login.vue'

const page = ref(window.location.hash === '#realisations' ? 'realisations' : 'dashboard')

const updatePage = () => {
  page.value = window.location.hash === '#realisations' ? 'realisations' : 'dashboard'
}

onMounted(() => window.addEventListener('hashchange', updatePage))
onBeforeUnmount(() => window.removeEventListener('hashchange', updatePage))
</script>

<template>
  <Login/>
  <Dashboard v-if="page === 'dashboard'" />
  <FormulaireRealisation v-else-if="page === 'realisations'" />
</template>
