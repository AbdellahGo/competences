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

// Filtres
const recherche = ref('')
const categorieSelectionnee = ref('') // Stocke l'ID de la catégorie choisie dans le menu déroulant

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

// 4. Connexion et récupération des données
onMounted(async () => {
  messageEtat.value = 'Connexion en cours avec collab@s11.fr...'

  //MODIFIER POUR QUAND LOGIN FONCTIONNERA
  
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'collab@s11.fr',
    password: 'Collab123'
  })

  if (authError) {
    messageEtat.value = 'Erreur de connexion : ' + authError.message
    return
  }
  
  utilisateur.value = authData.user
  messageEtat.value = 'Chargement des données...'

  // Récupération des catégories
  const { data: catData, error: catError } = await supabase.from('categorie').select('*')
  if (!catError) listeCategories.value = catData

  // Récupération des compétences
  const { data: compData, error: compError } = await supabase.from('competence').select('*')
  if (compError) {
    messageEtat.value = 'Erreur chargement : ' + compError.message
  } else {
    listeCompetences.value = compData
    messageEtat.value = `Connecté. ${compData.length} compétences prêtes.`
  }
})

// 5. Filtrage (Menu déroulant + Recherche textuelle)
const competencesFiltrees = computed(() => {
  // A. On ajoute le nom de la catégorie à chaque compétence
  let resultat = listeCompetences.value.map(comp => {
    const cat = listeCategories.value.find(c => c.id_categorie === comp.id_categorie)
    return {
      ...comp,
      nom_categorie: cat ? cat.nom : 'Non classée',
      code_categorie: cat ? cat.code : ''
    }
  })

  // B. Filtre par le menu déroulant des catégories
  if (categorieSelectionnee.value !== '') {
    resultat = resultat.filter(comp => comp.id_categorie === categorieSelectionnee.value)
  }

  // C. Filtre par le texte de la barre de recherche
  if (recherche.value !== '') {
    const terme = recherche.value.toLowerCase()
    resultat = resultat.filter(comp => 
      (comp.code && comp.code.toLowerCase().includes(terme)) || 
      (comp.nom && comp.nom.toLowerCase().includes(terme)) ||
      (comp.nom_categorie && comp.nom_categorie.toLowerCase().includes(terme))
    )
  }

  return resultat
})

// 6. Soumission du formulaire
const enregistrerRealisation = async () => {
  if (form.competencesSelect.length === 0) {
    alert("Erreur : Veuillez sélectionner au moins une compétence.")
    return
  }

  messageEtat.value = 'Enregistrement en cours...'

  // A. Insertion Situation
  const { data: situationData, error: sitError } = await supabase
    .from('situation')
    .insert([{
        nom: form.nom,
        description: form.description,
        date_debut: form.date_debut,
        date_fin: form.date_fin || null, 
        type: form.type,
        source: form.source,
        id_utilisateur: utilisateur.value.id 
    }]).select() 

  if (sitError) {
    messageEtat.value = 'Erreur (Situation) : ' + sitError.message
    return
  }

  const idSit = situationData[0].id_situation

  // B. Insertion Liaisons (Valider)
  const liaisons = form.competencesSelect.map(idComp => ({
    id_situation: idSit,
    id_competence: idComp
  }))

  const { error: valError } = await supabase.from('valider').insert(liaisons)

  if (valError) {
    messageEtat.value = 'Erreur (Liaison) : ' + valError.message
    return
  }

  messageEtat.value = `Succès ! Situation n°${idSit} enregistrée.`
  alert("Réalisation ajoutée avec succès !")
  
  // Reset tout
  form.type = ''
  form.nom = ''
  form.description = ''
  form.date_debut = ''
  form.date_fin = ''
  form.source = ''
  form.competencesSelect = []
  recherche.value = '' 
  categorieSelectionnee.value = '' // On remet le select sur "Toutes les catégories"
}
</script>

<template>
  <div>
    <h2>Nouvelle Réalisation</h2>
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
          <textarea v-model="form.description" required rows="4" style="width: 300px;"></textarea>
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

        <!-- Section 6 : Compétences -->
        <div>
          <label><strong>6. Compétences mobilisées * :</strong></label><br/>
          
          <!-- Ligne des filtres : Recherche + Select Catégorie -->
          <div style="margin-bottom: 10px;">
            <input 
              type="text" 
              v-model="recherche" 
              placeholder="Rechercher (ex: web...)" 
              style="width: 250px; margin-right: 10px;" 
            />
            
            <select v-model="categorieSelectionnee" style="width: 250px; padding: 2px;">
              <option value="">-- Toutes les catégories --</option>
              <option v-for="cat in listeCategories" :key="cat.id_categorie" :value="cat.id_categorie">
                {{ cat.code }} - {{ cat.nom }}
              </option>
            </select>
          </div>

          <!-- Liste des compétences avec scroll -->
          <div style="border: 1px solid #ccc; padding: 10px; width: 510px; max-height: 250px; overflow-y: auto;">
            
            <div v-if="listeCompetences.length === 0" style="color: gray; font-style: italic;">
              Chargement ou base de données vide...
            </div>
            
            <div v-else-if="competencesFiltrees.length === 0" style="color: gray; font-style: italic;">
              Aucune compétence ne correspond à vos filtres.
            </div>

            <div v-for="comp in competencesFiltrees" :key="comp.id_competence" style="margin-bottom: 8px;">
              <label style="cursor: pointer;">
                <input type="checkbox" :value="comp.id_competence" v-model="form.competencesSelect" />
                <strong>{{ comp.code }}</strong> - {{ comp.nom }}
              </label>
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
          <button type="submit" :disabled="listeCompetences.length === 0" style="padding: 10px 20px; font-weight: bold;">
            Enregistrer dans la base de données
          </button>
        </div>

      </form>
    </div>
  </div>
</template>