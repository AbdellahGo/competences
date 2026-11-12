<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { createClient } from '@supabase/supabase-js'

// 1. Initialisation de Supabase
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = createClient(supabaseUrl, supabaseKey)

// 2. États de la page
const utilisateur = ref(null)
const messageEtat = ref('En attente de connexion...')

// Les listes issues de la base de données
const listeCompetences = ref([])
const listeCategories = ref([])
const recherche = ref('')

// 3. Modèle du formulaire
const form = reactive({
  type: '',
  nom: '',
  description: '',
  date_debut: '',
  date_fin: '',
  source: '',
  competencesSelect: []
})

// 4. Connexion automatique et récupération des données
onMounted(async () => {
  messageEtat.value = 'Connexion en cours avec collab@s11.fr...'
  
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'collab@s11.fr',
    password: 'Collab123'
  })

  if (authError) {
    messageEtat.value = 'Erreur de connexion : ' + authError.message
    return
  }
  
  utilisateur.value = authData.user

  messageEtat.value = 'Chargement des catégories et des compétences...'

  // A. Récupération des catégories
  const { data: catData, error: catError } = await supabase.from('categorie').select('*')
  if (!catError) {
    listeCategories.value = catData
  }

  // B. Récupération des compétences
  const { data: compData, error: compError } = await supabase.from('competence').select('*')

  if (compError) {
    messageEtat.value = 'Erreur lors du chargement des compétences : ' + compError.message
  } else {
    listeCompetences.value = compData
    messageEtat.value = `Connecté. ${compData.length} compétences et ${catData ? catData.length : 0} catégories chargées.`
  }
})

// 5. Liste calculée en temps réel avec les catégories intégrées
const competencesFiltrees = computed(() => {
  // On associe la catégorie à chaque compétence
  const competencesEnrichies = listeCompetences.value.map(comp => {
    // On cherche la catégorie qui correspond à l'id_categorie de la compétence
    const categorie = listeCategories.value.find(c => c.id_categorie === comp.id_categorie)
    return {
      ...comp,
      nom_categorie: categorie ? categorie.nom : 'Non classée',
      code_categorie: categorie && categorie.code ? categorie.code : ''
    }
  })

  // Si aucune recherche, on retourne tout
  if (recherche.value === '') {
    return competencesEnrichies
  }

  // Sinon on filtre par code de comp, nom de comp, OU nom de la catégorie
  const terme = recherche.value.toLowerCase()
  return competencesEnrichies.filter(comp => 
    (comp.code && comp.code.toLowerCase().includes(terme)) || 
    (comp.nom && comp.nom.toLowerCase().includes(terme)) ||
    (comp.nom_categorie && comp.nom_categorie.toLowerCase().includes(terme)) ||
    (comp.code_categorie && comp.code_categorie.toLowerCase().includes(terme))
  )
})

// 6. Soumission du formulaire
const enregistrerRealisation = async () => {
  if (form.competencesSelect.length === 0) {
    alert("Erreur : Veuillez sélectionner au moins une compétence.")
    return
  }
  
  if (!utilisateur.value) {
    alert("Erreur : Vous n'êtes pas connecté.")
    return
  }

  messageEtat.value = 'Enregistrement de la situation en cours...'

  // A. Insertion de la situation
  const { data: situationData, error: situationError } = await supabase
    .from('situation')
    .insert([{
        nom: form.nom,
        description: form.description,
        date_debut: form.date_debut,
        date_fin: form.date_fin || null, 
        type: form.type,
        source: form.source,
        id_utilisateur: utilisateur.value.id 
    }])
    .select() 

  if (situationError) {
    messageEtat.value = 'Erreur lors de la création de la situation : ' + situationError.message
    return
  }

  const idNouvelleSituation = situationData[0].id_situation

  // B. Insertion des liaisons compétences/situations
  const liaisonsValider = form.competencesSelect.map(idComp => {
    return {
      id_situation: idNouvelleSituation,
      id_competence: idComp
    }
  })

  const { error: validerError } = await supabase.from('valider').insert(liaisonsValider)

  if (validerError) {
    messageEtat.value = 'Erreur lors de la liaison des compétences : ' + validerError.message
    return
  }

  // C. Succès
  messageEtat.value = `Succès ! Situation n°${idNouvelleSituation} enregistrée.`
  alert("Réalisation ajoutée avec succès à la base de données !")
  
  // Reset
  form.type = ''
  form.nom = ''
  form.description = ''
  form.date_debut = ''
  form.date_fin = ''
  form.source = ''
  form.competencesSelect = []
  recherche.value = '' 
}
</script>

<template>
  <div>
    <h2>Nouvelle Réalisation (Test avec Vraie BDD)</h2>
    <div style="border: 1px solid black; padding: 10px; margin-bottom: 20px;">
      <strong>Statut : </strong> {{ messageEtat }}
    </div>

    <div v-if="utilisateur">
      <form @submit.prevent="enregistrerRealisation">
        
        <div>
          <label><strong>1. Type de réalisation * :</strong></label><br/>
          <input type="radio" value="Professionnelle" v-model="form.type" required /> Professionnelle
          <input type="radio" value="Personnelle" v-model="form.type" required /> Personnelle
        </div>
        <br/>

        <div>
          <label><strong>2. Nom de la réalisation * :</strong></label><br/>
          <input type="text" v-model="form.nom" required style="width: 300px;" />
        </div>
        <br/>

        <div>
          <label><strong>3. Description * :</strong></label><br/>
          <textarea v-model="form.description" required rows="5" style="width: 300px;"></textarea>
        </div>
        <br/>

        <div>
          <label><strong>4. Date de début * :</strong></label>
          <input type="date" v-model="form.date_debut" required />
          <label style="margin-left: 20px;"><strong>Date de fin :</strong></label>
          <input type="date" v-model="form.date_fin" />
        </div>
        <br/>

        <div>
          <label><strong>5. Source :</strong></label><br/>
          <input type="text" v-model="form.source" style="width: 300px;" />
        </div>
        <br/>

        <div>
          <label><strong>6. Compétences mobilisées * :</strong></label><br/>
          
          <input 
            type="text" 
            v-model="recherche" 
            placeholder="Rechercher (ex: 1.1, web...)" 
            style="width: 300px; margin-bottom: 10px;" 
          />

          <div style="border: 1px solid #ccc; padding: 10px; width: 450px; max-height: 250px; overflow-y: auto;">
            
            <div v-if="listeCompetences.length === 0" style="color: gray; font-style: italic;">
              Chargement ou base de données vide...
            </div>
            
            <div v-else-if="competencesFiltrees.length === 0" style="color: gray; font-style: italic;">
              Aucune compétence ne correspond à "{{ recherche }}".
            </div>

            <div v-for="comp in competencesFiltrees" :key="comp.id_competence" style="margin-bottom: 8px;">
              <input type="checkbox" :value="comp.id_competence" v-model="form.competencesSelect" />
              <strong>{{ comp.code }}</strong> - {{ comp.nom }}
              <br/>
              <em style="color: #666; font-size: 0.85em; margin-left: 25px;">
                (Catégorie : {{ comp.code_categorie }} {{ comp.nom_categorie }})
              </em>
            </div>
            
          </div>
        </div>
        <br/>
        <hr />
        
        <div>
          <button type="submit" :disabled="listeCompetences.length === 0">Enregistrer dans la base de données</button>
        </div>

      </form>
    </div>
  </div>
</template>