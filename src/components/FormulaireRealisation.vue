<script setup>
import { ref, reactive, onMounted, computed, watch } from 'vue'
import { createClient } from '@supabase/supabase-js'

// 1. Initialisation de Supabase
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = createClient(supabaseUrl, supabaseKey)

// 2. États de la page
const utilisateur = ref(null)

// Les listes issues de la base de données
const listeCompetences = ref([])
const listeCategories = ref([])

// Filtres
const recherche = ref('')
const blocSelectionne = ref('') // Niveau 1
const categorieSelectionnee = ref('') // Niveau 2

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
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'collab@s11.fr',
    password: 'Collab123'
  })

  if (authError) {
    alert('Erreur de connexion : ' + authError.message)
    return
  }
  
  utilisateur.value = authData.user

  // Récupération de TOUTES les catégories
  const { data: catData, error: catError } = await supabase.from('categorie').select('*')
  if (!catError) listeCategories.value = catData

  // Récupération de TOUTES les compétences
  const { data: compData, error: compError } = await supabase.from('competence').select('*')
  if (compError) {
    alert('Erreur chargement : ' + compError.message)
  } else {
    listeCompetences.value = compData
  }
})

// --- GESTION DES LISTES DEROULANTES ---

// Réinitialiser la catégorie si on change le bloc parent
watch(blocSelectionne, () => {
  categorieSelectionnee.value = ''
})

// Liste des Blocs (Catégories racines)
const listeBlocsPrincipaux = computed(() => {
  return listeCategories.value.filter(cat => cat.id_categorie1 === null)
})

// Liste des Catégories (Niveau 2), filtrée selon le bloc choisi
const listeSousCategories = computed(() => {
  let sousCats = listeCategories.value.filter(cat => cat.id_categorie1 !== null)
  if (blocSelectionne.value !== '') {
    sousCats = sousCats.filter(cat => cat.id_categorie1 === blocSelectionne.value)
  }
  return sousCats
})

// 5. Filtrage final des compétences
const competencesFiltrees = computed(() => {
  // A. On enrichit la compétence avec sa catégorie et son bloc parent
  let resultat = listeCompetences.value.map(comp => {
    const sousCat = listeCategories.value.find(c => c.id_categorie === comp.id_categorie)
    const idBlocParent = (sousCat && sousCat.id_categorie1) ? sousCat.id_categorie1 : null

    return {
      ...comp,
      nom_sous_categorie: sousCat ? sousCat.nom : 'Non classée',
      code_sous_categorie: sousCat ? sousCat.code : '',
      id_bloc_parent: idBlocParent
    }
  })

  // B. Filtre par Catégorie (Niveau 2)
  if (categorieSelectionnee.value !== '') {
    resultat = resultat.filter(comp => comp.id_categorie === categorieSelectionnee.value)
  } 
  // C. Sinon, Filtre par Bloc (Niveau 1)
  else if (blocSelectionne.value !== '') {
    resultat = resultat.filter(comp => comp.id_bloc_parent === blocSelectionne.value)
  }

  // D. Filtre par texte (Recherche)
  if (recherche.value !== '') {
    const terme = recherche.value.toLowerCase()
    resultat = resultat.filter(comp => 
      (comp.code && comp.code.toLowerCase().includes(terme)) || 
      (comp.nom && comp.nom.toLowerCase().includes(terme)) ||
      (comp.nom_sous_categorie && comp.nom_sous_categorie.toLowerCase().includes(terme))
    )
  }

  // E. TRI FINAL PAR CODE (Ordre croissant : 1.1.1, 1.1.2, 1.1.3...)
  resultat.sort((a, b) => {
    if (!a.code) return 1; // Si pas de code, on met à la fin
    if (!b.code) return -1;
    // localeCompare avec { numeric: true } gère parfaitement les nombres dans les chaînes
    return a.code.localeCompare(b.code, undefined, { numeric: true });
  })

  return resultat
})

// 6. Soumission du formulaire
const enregistrerRealisation = async () => {
  if (form.competencesSelect.length === 0) {
    alert("Erreur : Veuillez sélectionner au moins une compétence.")
    return
  }

  // Insertion Situation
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
    alert('Erreur (Situation) : ' + sitError.message)
    return
  }

  const idSit = situationData[0].id_situation

  // Insertion Liaisons
  const liaisons = form.competencesSelect.map(idComp => ({
    id_situation: idSit,
    id_competence: idComp
  }))

  const { error: valError } = await supabase.from('valider').insert(liaisons)

  if (valError) {
    alert('Erreur (Liaison) : ' + valError.message)
    return
  }

  alert("Réalisation ajoutée avec succès !")
  
  // Reset
  form.type = ''
  form.nom = ''
  form.description = ''
  form.date_debut = ''
  form.date_fin = ''
  form.source = ''
  form.competencesSelect = []
  recherche.value = '' 
  blocSelectionne.value = '' 
  categorieSelectionnee.value = ''
}
</script>

<template>
  <div>
    <h2>Nouvelle Réalisation</h2>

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

        <!-- Section 6 : Compétences avec doubles filtres -->
        <div>
          <label><strong>6. Compétences mobilisées * :</strong></label><br/>
          
          <div style="margin-bottom: 15px; display: flex; flex-direction: column; gap: 10px;">
            
            <!-- Barre de recherche -->
            <input 
              type="text" 
              v-model="recherche" 
              placeholder="Rechercher (ex: web...)" 
              style="width: 300px; padding: 4px;" 
            />
            
            <!-- Les deux listes déroulantes -->
            <div style="display: flex; gap: 15px;">
              
              <select v-model="blocSelectionne" style="width: 280px; padding: 4px;">
                <option value="">-- Tous les Blocs --</option>
                <option v-for="bloc in listeBlocsPrincipaux" :key="bloc.id_categorie" :value="bloc.id_categorie">
                  Bloc {{ bloc.code }} : {{ bloc.nom }}
                </option>
              </select>

              <select v-model="categorieSelectionnee" style="width: 300px; padding: 4px;">
                <option value="">-- Toutes les Catégories --</option>
                <option v-for="cat in listeSousCategories" :key="cat.id_categorie" :value="cat.id_categorie">
                  {{ cat.code }} - {{ cat.nom }}
                </option>
              </select>

            </div>
          </div>

          <!-- Liste des compétences avec scroll -->
          <div style="border: 1px solid #ccc; padding: 10px; width: 620px; max-height: 350px; overflow-y: auto;">
            
            <div v-if="listeCompetences.length === 0" style="color: gray; font-style: italic;">
              Chargement ou base de données vide...
            </div>
            
            <div v-else-if="competencesFiltrees.length === 0" style="color: gray; font-style: italic;">
              Aucune compétence ne correspond à vos filtres.
            </div>

            <div v-for="comp in competencesFiltrees" :key="comp.id_competence" style="margin-bottom: 12px;">
              <label style="cursor: pointer; display: flex; align-items: flex-start;">
                <input type="checkbox" :value="comp.id_competence" v-model="form.competencesSelect" style="margin-top: 3px; margin-right: 8px;" />
                <div>
                  <strong>{{ comp.code }}</strong> - {{ comp.nom }}<br/>
                  <span style="color: #666; font-size: 0.85em; font-style: italic;">
                    ↳ {{ comp.code_sous_categorie }} {{ comp.nom_sous_categorie }}
                  </span>
                </div>
              </label>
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