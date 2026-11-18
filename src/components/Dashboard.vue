<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../lib/supabase'

const nbCompetences = ref(0)
const nbRealisations = ref(0)
const nbProfils = ref(0)
const dernieresCompetences = ref([])
const chargement = ref(true)

onMounted(async () => {
  const { data: compData } = await supabase.from('competences').select('*')
  if (compData) {
    nbCompetences.value = compData.length
    dernieresCompetences.value = compData
  }

  const { data: realData } = await supabase.from('realisations').select('id')
  if (realData) nbRealisations.value = realData.length

  const { data: profData } = await supabase.from('profiles').select('id')
  if (profData) nbProfils.value = profData.length

  chargement.value = false
})
</script>

<template>
  <nav class="navbar navbar-expand-lg navbar-dark bg-primary mb-4">
    <div class="container">
      <a class="navbar-brand fw-bold" href="#">Suivi Compétences</a>
      <div class="navbar-nav ms-auto">
        <a class="nav-link active" href="#">Accueil</a>
        <a class="nav-link" href="#">Compétences</a>
        <a class="nav-link" href="#">Réalisations</a>
        <a class="nav-link" href="#">Mon Profil</a>
        <a class="nav-link" href="#">login</a>
      </div>
    </div>
  </nav>

  <div class="container">
    <div class="p-4 mb-4 bg-white rounded-3 shadow-sm border">
      <h1 class="h3 fw-bold">Bienvenue sur votre espace Compétences 👋</h1>
      <p class="text-muted mb-0">
        Consultez l'avancement de vos compétences BTS SIO et gérez vos réalisations professionnelles.
      </p>
    </div>

    <div class="row g-3 mb-4">
      <div class="col-md-4">
        <div class="card text-center shadow-sm border-0">
          <div class="card-body">
            <h5 class="card-title text-muted">Compétences</h5>
            <p class="display-5 fw-bold text-primary mb-0">{{ nbCompetences }}</p>
          </div>
        </div>
      </div>

      <div class="col-md-4">
        <div class="card text-center shadow-sm border-0">
          <div class="card-body">
            <h5 class="card-title text-muted">Réalisations</h5>
            <p class="display-5 fw-bold text-success mb-0">{{ nbRealisations }}</p>
          </div>
        </div>
      </div>

      <div class="col-md-4">
        <div class="card text-center shadow-sm border-0">
          <div class="card-body">
            <h5 class="card-title text-muted">Utilisateurs</h5>
            <p class="display-5 fw-bold text-dark mb-0">{{ nbProfils }}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="card shadow-sm border-0">
      <div class="card-header bg-white fw-bold d-flex justify-content-between align-items-center">
        <span>Référentiel des compétences disponibles</span>
        <a class="nav-link" href="#realisations">+ Nouvelles Réalisations</a>
      </div>
      <div class="card-body">
        <p v-if="chargement" class="text-center text-muted">Chargement des données...</p>

        <table v-else class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Code</th>
              <th>Libellé</th>
              <th>Catégorie</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="comp in dernieresCompetences" :key="comp.id">
              <td><span class="badge bg-primary">{{ comp.code }}</span></td>
              <td>{{ comp.libelle }}</td>
              <td class="text-muted">{{ comp.categorie }}</td>
            </tr>
            <tr v-if="dernieresCompetences.length === 0">
              <td colspan="3" class="text-center text-muted">Aucune compétence trouvée.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>