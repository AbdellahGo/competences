<script setup>
import { ref, onMounted } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { supabase } from '../lib/supabase'

const router = useRouter()
const nbCompetences = ref(0)
const nbRealisations = ref(0)
const dernieresCompetences = ref([])
const chargement = ref(true)

const logout = async () => {
  const { error } = await supabase.auth.signOut()

  if (error) {
    alert('Erreur lors de la déconnexion : ' + error.message)
    return
  }

  await router.push({ name: 'login' })
}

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
  <nav class="navbar navbar-expand-lg navbar-dark bg-primary mb-4">
    <div class="container">
      <RouterLink class="navbar-brand d-flex align-items-center" to="/collaborateur">
        <img
          src="../assets/logo_SC.png"
          alt="Suivi Compétences"
          height="64"
          class="d-inline-block align-text-top"
        />
      </RouterLink>

      <div class="navbar-nav ms-auto">
        <RouterLink class="navbar-brand fw-bold" to="collaborateur/SuiviCompetence">
	        Suivi Compétences
        </RouterLink>

        <RouterLink class="nav-link" to="/competences">
          Compétences
        </RouterLink>

        <RouterLink class="nav-link" to="/collaborateur/realisations">
          Réalisations
        </RouterLink>

        <RouterLink class="nav-link" to="/profil">
          Mon Profil
        </RouterLink>

        <bouton @click.prevent="logout">
          Deconnection
        </bouton>
      </div>
    </div>
  </nav>

  <div class="container">
    <div class="p-4 mb-4 bg-white rounded-3 shadow-sm border">
      <h1 class="h3 fw-bold">Bienvenue sur votre espace Compétences</h1>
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
    </div>

    <div class="card shadow-sm border-0">
      <div class="card-header bg-white fw-bold d-flex justify-content-between align-items-center">
        <span>Référentiel des compétences disponibles</span>
        <RouterLink class="nav-link" to="/collaborateur/newrealisations">
          + Nouvelles Réalisations
        </RouterLink>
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