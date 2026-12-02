<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../lib/supabase'
import Icone from './Icone.vue'
import Chart from 'chart.js/auto'

const nbCompetences = ref(0)
const nbCompetencesValidees = ref(0)
const competencesCamembert = ref([])
const evolutionTemporelle = ref([])
const chargement = ref(true)

const canvasPie = ref(null)
const canvasLine = ref(null)
let pieInstance = null
let lineInstance = null

onMounted(async () => {
  // 1. Récupérer le collaborateur connecté (JWT)
  const { data: authData } = await supabase.auth.getUser()
  const userId = authData?.user?.id

  // 2. Récupérer le référentiel complet des compétences (calcul dynamique depuis la BDD)
  const { data: compData } = await supabase.from('competence').select('*')
  if (compData) {
    nbCompetences.value = compData.length
  }

  // 3. Récupérer les réalisations effectuées par le collaborateur connecté
  if (userId) {
    const { data: mesSituations } = await supabase
      .from('situation')
      .select('id_situation, date_debut')
      .eq('id_utilisateur', userId)
      .order('date_debut', { ascending: true })

    if (mesSituations) {
      // 4. Récupérer les compétences validées liées à ces réalisations
      const mesIdsSituations = mesSituations.map((s) => s.id_situation)
      if (mesIdsSituations.length > 0 && compData) {
        const { data: valData } = await supabase
          .from('valider')
          .select('id_situation, id_competence')
          .in('id_situation', mesIdsSituations)

        if (valData && valData.length > 0) {
          // A. Données pour le camembert (nombre de validations par compétence)
          const compteurParComp = {}
          valData.forEach((v) => {
            compteurParComp[v.id_competence] = (compteurParComp[v.id_competence] || 0) + 1
          })

          competencesCamembert.value = Object.entries(compteurParComp)
            .map(([idComp, total]) => {
              const comp = compData.find((c) => String(c.id_competence) === String(idComp))
              return {
                label: comp ? `${comp.code} - ${comp.nom}` : `Compétence #${idComp}`,
                code: comp ? comp.code : '',
                total
              }
            })
            .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))

          // B. Données pour la courbe temporelle cumulative
          const compParSituation = {}
          valData.forEach((v) => {
            if (!compParSituation[v.id_situation]) {
              compParSituation[v.id_situation] = []
            }
            compParSituation[v.id_situation].push(v.id_competence)
          })

          const competencesDejaValidees = new Set()
          const pointsParDate = {}

          mesSituations.forEach((sit) => {
            const dateCle = sit.date_debut || 'Sans date'
            const comps = compParSituation[sit.id_situation] || []

            comps.forEach((idComp) => {
              competencesDejaValidees.add(String(idComp))
            })

            pointsParDate[dateCle] = competencesDejaValidees.size
          })

          nbCompetencesValidees.value = competencesDejaValidees.size

          evolutionTemporelle.value = Object.entries(pointsParDate).map(([date, totalCumule]) => ({
            date,
            totalCumule
          }))
        }
      }
    }
  }

  chargement.value = false

  // 5. Dessiner les deux graphiques Chart.js
  await nextTick()

  // Graphique 1 : Doughnut (anneau) à droite et légende (codes) à gauche
  if (canvasPie.value && competencesCamembert.value.length > 0) {
    if (pieInstance) pieInstance.destroy()

    pieInstance = new Chart(canvasPie.value, {
      type: 'doughnut',
      data: {
        labels: competencesCamembert.value.map((c) => c.label),
        datasets: [
          {
            label: 'Validations',
            data: competencesCamembert.value.map((c) => c.total),
            backgroundColor: [
              '#ff6384',
              '#ff9f40',
              '#ffcd56',
              '#4bc0c0',
              '#36a2eb',
              '#9966ff',
              '#c9cbcf'
            ]
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'left',
            align: 'center'
          }
        }
      }
    })
  }

  // Graphique 2 : Courbe temporelle cumulative
  if (canvasLine.value && evolutionTemporelle.value.length > 0) {
    if (lineInstance) lineInstance.destroy()

    lineInstance = new Chart(canvasLine.value, {
      type: 'line',
      data: {
        labels: evolutionTemporelle.value.map((p) => p.date),
        datasets: [
          {
            label: 'Compétences du référentiel validées (cumul)',
            data: evolutionTemporelle.value.map((p) => p.totalCumule),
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
          Compétences validées
          <span class="sc-stat__icone sc-stat__icone--vert"><Icone nom="dossier" /></span>
        </div>
        <div class="sc-stat__chiffre">{{ nbCompetencesValidees }} / {{ nbCompetences }}</div>
        <div class="sc-stat__pied">Compétences validées sur le référentiel</div>
      </article>
    </div>

    <!-- Graphique 1 : Camembert des compétences validées -->
    <section class="sc-pile">
      <div class="sc-entete-section">
        <h2 class="sc-h3">Compétences validées</h2>
        <RouterLink class="sc-lien" to="/collaborateur/newrealisations">
          Nouvelle réalisation
          <Icone nom="fleche" taille="petite" />
        </RouterLink>
      </div>

      <p v-if="chargement" class="sc-texte-2">Chargement des données…</p>

      <div v-else-if="competencesCamembert.length === 0" class="sc-vide">
        <Icone nom="calques" taille="grande" />
        <p class="sc-vide__titre">Aucune compétence validée pour le moment</p>
        <p>Ajoutez une réalisation pour voir la répartition de vos compétences validées.</p>
      </div>

      <div v-else class="sc-tableau-cadre" style="height: 340px;">
        <canvas ref="canvasPie"></canvas>
      </div>
    </section>

    <!-- Graphique 2 : Évolution temporelle des compétences validées -->
    <section class="sc-pile">
      <div class="sc-entete-section">
        <h2 class="sc-h3">Évolution temporelle des compétences validées</h2>
      </div>

      <p v-if="chargement" class="sc-texte-2">Chargement des données…</p>

      <div v-else-if="evolutionTemporelle.length === 0" class="sc-vide">
        <Icone nom="calques" taille="grande" />
        <p class="sc-vide__titre">Aucune donnée temporelle disponible</p>
        <p>Ajoutez une réalisation avec une date pour suivre votre progression.</p>
      </div>

      <div v-else class="sc-tableau-cadre">
        <canvas ref="canvasLine"></canvas>
      </div>
    </section>

  </div>
</template>