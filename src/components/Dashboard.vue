<script setup>
import { ref, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../lib/supabase'
import Icone from './Icone.vue'

// La déconnexion est maintenant dans MenuPrincipal.vue (disponible sur toutes les pages)

const nbCompetences = ref(0)
const nbRealisations = ref(0)
const dernieresCompetences = ref([])
const chargement = ref(true)

onMounted(async () => {
  const { data: compData } = await supabase.from('competence').select('*')
  if (compData) {
    nbCompetences.value = compData.length
    dernieresCompetences.value = compData
  }

  const { data: realData } = await supabase.from('situation').select('id_situation')
  if (realData) nbRealisations.value = realData.length

  chargement.value = false
})
</script>

<template>
  <div class="sc-pile sc-pile--large">

    <!-- Bandeau d'accueil -->
    <section class="sc-bandeau">
      <div>
        <p class="sc-surtitre">Espace collaborateur</p>
        <h1 class="sc-h1">Bienvenue sur votre espace <span class="sc-marque--plein">Compétences</span></h1>
        <p class="sc-bandeau__texte">
          Consultez l'avancement de vos compétences BTS SIO et gérez vos réalisations professionnelles.
        </p>
        <div class="sc-ligne">
          <RouterLink class="sc-btn sc-btn--accent" to="/collaborateur/newrealisations">
            <Icone nom="plus" />
            Nouvelle réalisation
          </RouterLink>
          <RouterLink class="sc-btn sc-btn--clair" to="/competences">
            Voir les compétences
            <Icone nom="fleche" />
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- Statistiques -->
    <div class="sc-grille">
      <article class="sc-stat">
        <div class="sc-stat__haut">
          Compétences du référentiel
          <span class="sc-stat__icone"><Icone nom="cible" /></span>
        </div>
        <div class="sc-stat__chiffre">{{ nbCompetences }}</div>
        <div class="sc-stat__pied">Compétences disponibles</div>
      </article>

      <article class="sc-stat">
        <div class="sc-stat__haut">
          Réalisations
          <span class="sc-stat__icone sc-stat__icone--vert"><Icone nom="dossier" /></span>
        </div>
        <div class="sc-stat__chiffre">{{ nbRealisations }}</div>
        <div class="sc-stat__pied">Réalisations enregistrées</div>
      </article>
    </div>

    <!-- Référentiel -->
    <section class="sc-pile">
      <div class="sc-entete-section">
        <h2 class="sc-h3">Référentiel des compétences disponibles</h2>
        <RouterLink class="sc-lien" to="/collaborateur/newrealisations">
          Nouvelle réalisation
          <Icone nom="fleche" taille="petite" />
        </RouterLink>
      </div>

      <p v-if="chargement" class="sc-texte-2">Chargement des données…</p>

      <div v-else-if="dernieresCompetences.length === 0" class="sc-vide">
        <Icone nom="calques" taille="grande" />
        <p class="sc-vide__titre">Aucune compétence trouvée</p>
        <p>Le référentiel est vide ou n'a pas pu être chargé.</p>
      </div>

      <div v-else class="sc-tableau-cadre">
        <table class="sc-tableau">
          <thead>
            <tr>
              <th>Code</th>
              <th>Compétence</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="comp in dernieresCompetences" :key="comp.id_competence">
              <td>
                <!-- La couleur du bloc vient du 1er chiffre du code (1.x → bloc 1) -->
                <span class="sc-comp" :class="'sc-comp--b' + String(comp.code).charAt(0)">{{ comp.code }}</span>
              </td>
              <td>{{ comp.nom }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

  </div>
</template>
