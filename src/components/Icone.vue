<script setup>
// Affiche une icône du sprite (voir IconesSprite.vue)
// Exemples : <Icone nom="plus" />   <Icone nom="fleche" taille="petite" />
defineProps({
  nom: { type: String, required: true },
  taille: { type: String, default: '' } // '', 'petite' ou 'grande'
})
</script>

<template>
  <svg class="sc-icone" :class="taille ? 'sc-icone--' + taille : ''" aria-hidden="true">
    <use :href="'#i-' + nom" />
  </svg>
</template>
