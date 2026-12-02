<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../lib/supabase'
import Icone from './Icone.vue'
import Chart from 'chart.js/auto'

const nbCompetences = ref(0)
const nbRealisationsFaites = ref(0)
const nbRealisationsTotal = ref(0)
const competencesValidees = ref([])
const chargement = ref(true)
const canvasChart = ref(null)
let chartInstance = null

onMounted(async () => {
  // 1. Récupérer le collaborateur connecté (JWT)
  const { data: authData } = await supabase.auth.getUser()
  const userId = authData?.user?.id

  // 2. Récupérer le référentiel des compétences
  const { data: compData } = await supabase.from('competence').select('*')
  if (compData) {
    nbCompetences.value = compData.length
  }

  // 3. Récupérer toutes les situations pour calculer "faites / total"
  const { data: realData } = await supabase.from('situation').select('id_situation, id_utilisateur')
  if (realData) {
    nbRealisationsTotal.value = realData.length
    const mesSituations = userId
      ? realData.filter((s) => s.id_utilisateur === userId)
      : []
    nbRealisationsFaites.value = mesSituations.length

    // 4. Récupérer les compétences validées liées aux réalisations du collaborateur
    const mesIdsSituations = mesSituations.map((s) => s.id_situation)
    if (mesIdsSituations.length > 0 && compData) {
      const { data: valData } = await supabase
        .from('valider')
        .select('id_situation, id_competence')
        .in('id_situation', mesIdsSituations)

      if (valData && valData.length > 0) {
        const compteur = {}
        valData.forEach((v) => {
          compteur[v.id_competence] = (compteur[v.id_competence] || 0) + 1
        })

        competencesValidees.value = Object.entries(compteur)
          .map(([idComp, total]) => {
            const comp = compData.find((c) => String(c.id_competence) === String(idComp))
            return {
              code: comp ? comp.code : `Comp #${idComp}`,
              nom: comp ? comp.nom : '',
              total
            }
          })
          // Tri croissant par nombre de validations pour que la courbe monte dans le bon sens
          .sort((a, b) => a.total - b.total || a.code.localeCompare(b.code, undefined, { numeric: true }))
      }
    }
  }

  chargement.value = false

  // 5. Dessiner la courbe Chart.js (style ligne avec aire sous la courbe dans le bon sens)
  await nextTick()
  if (canvasChart.value && competencesValidees.value.length > 0) {
    if (chartInstance) chartInstance.destroy()

    chartInstance = new Chart(canvasChart.value, {
      type: 'line',
      data: {
        labels: competencesValidees.value.map((c) => c.code),
        datasets: [
          {
            label: 'Compétences validées',
            data: competencesValidees.value.map((c) => c.total),
            borderColor: '#ff4d79',
            backgroundColor: 'rgba(255, 77, 121, 0.25)',
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#ff4d79',
            pointBorderWidth: 2,
            pointRadius: 5,
            tension: 0.35,
            fill: 'start'
          }
        ]
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    })
  }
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
          Réalisations faites / total
          <span class="sc-stat__icone sc-stat__icone--vert"><Icone nom="dossier" /></span>
        </div>
        <div class="sc-stat__chiffre">{{ nbRealisationsFaites }} / {{ nbRealisationsTotal }}</div>
        <div class="sc-stat__pied">Réalisations faites sur le total enregistré</div>
      </article>
    </div>

    <!-- Graphique courbe Chart.js des compétences validées -->
    <section class="sc-pile">
      <div class="sc-entete-section">
        <h2 class="sc-h3">Compétences validées</h2>
        <RouterLink class="sc-lien" to="/collaborateur/newrealisations">
          Nouvelle réalisation
          <Icone nom="fleche" taille="petite" />
        </RouterLink>
      </div>

      <p v-if="chargement" class="sc-texte-2">Chargement des données…</p>

      <div v-else-if="competencesValidees.length === 0" class="sc-vide">
        <Icone nom="calques" taille="grande" />
        <p class="sc-vide__titre">Aucune compétence validée pour le moment</p>
        <p>Ajoutez une réalisation pour voir vos compétences validées s'afficher ici.</p>
      </div>

      <div v-else class="sc-tableau-cadre">
        <canvas ref="canvasChart"></canvas>
      </div>
    </section>

  </div>
</template>