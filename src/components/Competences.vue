<script setup>

import { ref, reactive, onMounted, computed, watch } from 'vue'
import { supabase } from '../lib/supabase'

//////////////////////////////////////////////////////////////////////////////////////////////////// Partie Supabase

// Initialisation de l'utilisateur Supabase

//////////////////////////////////////////////////////////////////////////////////////////////////// variables

// Initialisation des variables
const listeCompetences = ref([])
const listeCategories = ref([])
const blocSelectionne = ref('')
const categorieSelectionne = ref('')
const categoriesOuvertes = ref ([])
const competenceSelectionne = ref('')
let resetB = document.getElementById('resetB')

//////////////////////////////////////////////////////////////////////////////////////////////////// fonction à l'initialisation de la page

// On utilise onMounted pour exécuter le code au chargement de la page
onMounted(async () => {

    const {data:authData,error:authError} = await supabase.auth.getUser()
    // Récupération des compétences
    const { data : compData, error : compError } = await supabase
        .from('competence')
        .select('*')
    if (!compError) listeCompetences.value = compData

    // Récupération des catégories
    const { data: catData, error : catError } = await supabase
        .from('categorie')
        .select('*')
    if (!catError) listeCategories.value = catData

})

//////////////////////////////////////////////////////////////////////////////////////////////////// Patie filtrage (computed)

// Séparation des blocs de la table categorie
const listeBlocs = computed(() => {
    return listeCategories.value.filter(item => item.id_categorie1 === null)
})

// Séparation des catégories de la table categorie
const SousCategories = computed(() => {
    return listeCategories.value.filter(item => item.id_categorie1 !== null)
})

// Filtrage des 3 tableaux competences en fonction des blocs/catégories/compétences choisis pour ne laisser qu'un tableau visible
const blocsAffiches = computed (() => {

    // Tri en fonction de la catégorie choisie 
    if (categorieSelectionne.value) {
        const cat = listeCategories.value.find(c => c.id_categorie === categorieSelectionne.value)
        return listeBlocs.value.filter(b => b.id_categorie === cat?.id_categorie1)
    }


    // Tri en fonction du bloc choisi
    if (blocSelectionne.value) {
        return listeBlocs.value.filter(b => b.id_categorie === blocSelectionne.value)
    }

    //Aucun tri effectué, pas de filtres appliqués
    return listeBlocs.value

})

// Gestion de l'input des compétences pour ajouter le menu déroulant lors de l'ajout de caractères dans la zone de texte
const suggestionsCompetences = computed (() => {
    if (!competenceSelectionne.value) return []

    const recherche = normaliser(competenceSelectionne.value)
    return listeCompetences.value.filter(comp =>
        normaliser(comp.nom).includes(recherche)
    )
})

//////////////////////////////////////////////////////////////////////////////////////////////////// Fonctions utiles

// Permet l'affichage des bonnes catégories en fonction de quel bloc représente le tableau
function getCategoriesDuBloc(idBloc) {
    return SousCategories.value.filter(cat => {
        const appartientAuBloc = cat.id_categorie1 === idBloc
        const correspondAuFiltre = !categorieSelectionne.value || cat.id_categorie === categorieSelectionne.value
        return appartientAuBloc && correspondAuFiltre
    })
}

// Permet de récupérer les compétences d'une catégorie précise
function getCompetencesDeCategorie(idCat) {
    return listeCompetences.value.filter(comp => comp.id_categorie === idCat)
}

// Permet de gérer les ouvertures des catégories dans le tableau de compétences
function toggleCategorie(idCat) {
    if (categoriesOuvertes.value.includes(idCat)) {
        categoriesOuvertes.value = categoriesOuvertes.value.filter(id => id !== idCat)
    } else {
        categoriesOuvertes.value.push(idCat)
    }
}

// Fonction pour introduire le filtrage par compétence avec insertion automatique de la catégorie et du bloc
function choisirCompetence(comp) {
    competenceSelectionne.value = comp.nom
    categorieSelectionne.value = comp.id_categorie
    if (categoriesOuvertes.value.includes(comp.id_categorie)) {

    } else {
        categoriesOuvertes.value.push(comp.id_categorie)
    }
}

// Fonction pour clear toutes les input
function resetCompS() {
    blocSelectionne.value = ""
    categorieSelectionne.value = ""
    competenceSelectionne.value = ""
    categoriesOuvertes.value = []
}

// Fonction qui permet de faire correspondre les normes d'encodages, faisant fonctionner la recherche quand il y a un accent dans la compétence
function normaliser(string) {
    return string
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

//////////////////////////////////////////////////////////////////////////////////////////////////// Observateurs d'évènements

// Permet de mettre à vide les autres input si il y a changement dans les précédents inputs
watch(blocSelectionne, () => {
    categorieSelectionne.value = ""
    competenceSelectionne.value = ""
})

</script>

<template>

<div class="inputComp">

    <!-- Zone de texte pour rechercher un bloc -->
    <div class="inputCompBloc">
        <select name="CompBloc" id="CompBloc" v-model="blocSelectionne">
            <option value="">Choisissez un Bloc</option>
            <option v-for="bloc in listeBlocs" :key="bloc.id_categorie" :value="bloc.id_categorie">{{ bloc.code }} - {{ bloc.nom }}</option>
        </select>
    </div>

    <!-- Zone de texte pour rechercher une catégorie -->
    <div class="inputCategorie">
        <select name="CompCate" id="CompCate" v-model="categorieSelectionne">
            <option value="">Choisissez une Catégorie</option>
            <option v-for="SousCat in SousCategories" :key="SousCat.id_categorie" :value="SousCat.id_categorie">{{ SousCat.code }} - {{ SousCat.nom }}</option>
        </select>
    </div>

    <!-- Zone de texte pour rechercher une compétence -->
    <div class="inputCompetence" style="position: relative;">
        <input type="text" v-model="competenceSelectionne" placeholder="Entrez une compétence">

        <!--Menu déroulant de l'input-->
        <ul v-if="suggestionsCompetences.length > 0" class="dropdown">
            <li v-for="comp in suggestionsCompetences" :key="comp.id_competence" @click="choisirCompetence(comp)">
                {{ comp.code }} - {{ comp.nom }}
            </li>
        </ul>
    </div>

    <!-- Bouton pour clear les 3 formulaires -->
     <div class="inputReset">
        <input type="button" name="reset" id="resetB" value="Réinitialiser" @click="resetCompS">
     </div>

</div>

<div class="tableauCompetence" v-for="bloc in blocsAffiches" :key="bloc.id_categorie">
    <table>
        <thead>
            <tr>
                <th>Code</th>
                <th>Nom</th>
            </tr>
        </thead>
        <tbody>
            <template v-for="cat in getCategoriesDuBloc(bloc.id_categorie)" :key="cat.id_categorie">

                <!-- Ici on commence par initialiser les catégories en temps que bouton clicable pour dérouler les compétences affiliées -->
                <tr @click="toggleCategorie(cat.id_categorie)" style="cursor: pointer;">
                    <td>{{ cat.code }}</td>
                    <td>{{ cat.nom }}</td>
                </tr>

                <!-- Ensuite on ajoute un template pour afficher les compétences si elles ont été séléctionné -->
                <template v-if="categoriesOuvertes.includes(cat.id_categorie)">
                    <tr v-for="comp in getCompetencesDeCategorie(cat.id_categorie)" :key="comp.id_competence">
                        <td>{{ comp.code }}</td>
                        <td>{{ comp.nom }}</td>
                    </tr>
                </template>

            </template>
        </tbody>
    </table>
</div>

</template>