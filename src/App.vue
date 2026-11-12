<!-- <script setup></script>

<template>
  <h1>You did it!</h1>
  <p>
    Visit <a href="https://vuejs.org/" target="_blank" rel="noopener">vuejs.org</a> to read the
    documentation
  </p>
</template>

<style scoped></style> -->

<!-- Ethan - Test de fonctionnalité -->
<template>
  <main>
    <ProfilForm :idUtilisateur="1" />
  </main>
</template>

<script setup>
import ProfilForm from './components/ProfilForm.vue'
</script>
<!-- Ethan - Fin de Test de fonctionnalité -->