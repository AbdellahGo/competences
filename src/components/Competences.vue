<script setup>

import { ref, reactive, onMounted, computed, watch } from 'vue'
import { supabase } from '../lib/supabase'
import Icone from './Icone.vue'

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
        .order('code')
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

<div class="sc-entete-page">
    <div>
        <p class="sc-surtitre">Référentiel</p>
        <h1 class="sc-h1">Compétences</h1>
        <p class="sc-texte-2">Parcourez les compétences du BTS SIO par bloc et par catégorie. Cliquez sur une catégorie pour afficher ses compétences.</p>
    </div>
</div>

<div class="sc-pile sc-pile--large">

    <!-- Filtres -->
    <section class="sc-carte">
        <div class="sc-carte__entete">
            <h2 class="sc-h3">Filtres</h2>

            <!-- Bouton pour clear les 3 formulaires -->
            <button type="button" name="reset" id="resetB" class="sc-btn sc-btn--discret sc-btn--petit" @click="resetCompS">
                <Icone nom="croix" />
                Réinitialiser
            </button>
        </div>

        <div class="sc-grille">

            <!-- Liste pour choisir un bloc -->
            <div class="sc-champ">
                <label class="sc-label" for="CompBloc">Bloc</label>
                <select class="sc-input" name="CompBloc" id="CompBloc" v-model="blocSelectionne">
                    <option value="">Tous les blocs</option>
                    <option v-for="bloc in listeBlocs" :key="bloc.id_categorie" :value="bloc.id_categorie">{{ bloc.code }} - {{ bloc.nom }}</option>
                </select>
            </div>

            <!-- Liste pour choisir une catégorie -->
            <div class="sc-champ">
                <label class="sc-label" for="CompCate">Catégorie</label>
                <select class="sc-input" name="CompCate" id="CompCate" v-model="categorieSelectionne">
                    <option value="">Toutes les catégories</option>
                    <option v-for="SousCat in SousCategories" :key="SousCat.id_categorie" :value="SousCat.id_categorie">{{ SousCat.code }} - {{ SousCat.nom }}</option>
                </select>
            </div>

            <!-- Zone de texte pour rechercher une compétence -->
            <div class="sc-champ">
                <label class="sc-label" for="CompRecherche">Compétence</label>
                <div class="sc-suggestions-cadre">
                    <div class="sc-input-icone">
                        <Icone nom="recherche" />
                        <input class="sc-input" id="CompRecherche" type="text" v-model="competenceSelectionne" placeholder="Entrez une compétence" autocomplete="off">
                    </div>

                    <!-- Menu déroulant de l'input -->
                    <ul v-if="suggestionsCompetences.length > 0" class="sc-suggestions">
                        <li v-for="comp in suggestionsCompetences" :key="comp.id_competence">
                            <button type="button" @click="choisirCompetence(comp)">
                                <span class="sc-comp" :class="'sc-comp--b' + String(comp.code).charAt(0)">{{ comp.code }}</span>
                                {{ comp.nom }}
                            </button>
                        </li>
                    </ul>
                </div>
            </div>

        </div>
    </section>

    <!-- Un tableau par bloc -->
    <section class="sc-pile" v-for="bloc in blocsAffiches" :key="bloc.id_categorie">
        <div class="sc-entete-section">
            <h2 class="sc-h3 sc-ligne">
                <span class="sc-comp" :class="'sc-comp--b' + String(bloc.code).charAt(0)">Bloc {{ bloc.code }}</span>
                {{ bloc.nom }}
            </h2>
        </div>

        <div class="sc-tableau-cadre">
            <table class="sc-tableau">
                <thead>
                    <tr>
                        <th class="sc-tableau__col-code">Code</th>
                        <th>Nom</th>
                    </tr>
                </thead>
                <tbody>
                    <template v-for="cat in getCategoriesDuBloc(bloc.id_categorie)" :key="cat.id_categorie">

                        <!-- La catégorie est une ligne cliquable qui déroule ses compétences -->
                        <tr
                            class="sc-tableau__groupe"
                            tabindex="0"
                            :aria-expanded="categoriesOuvertes.includes(cat.id_categorie)"
                            @click="toggleCategorie(cat.id_categorie)"
                            @keydown.enter="toggleCategorie(cat.id_categorie)"
                        >
                            <td>
                                <span class="sc-ligne">
                                    <Icone nom="chevron" taille="petite" class="sc-tableau__chevron" />
                                    {{ cat.code }}
                                </span>
                            </td>
                            <td>{{ cat.nom }}</td>
                        </tr>

                        <!-- Les compétences, affichées si la catégorie est ouverte -->
                        <template v-if="categoriesOuvertes.includes(cat.id_categorie)">
                            <tr class="sc-tableau__enfant" v-for="comp in getCompetencesDeCategorie(cat.id_categorie)" :key="comp.id_competence">
                                <td><span class="sc-comp" :class="'sc-comp--b' + String(comp.code).charAt(0)">{{ comp.code }}</span></td>
                                <td>{{ comp.nom }}</td>
                            </tr>
                        </template>

                    </template>
                </tbody>
            </table>
        </div>
    </section>

    <!-- Rien à afficher -->
    <div v-if="blocsAffiches.length === 0" class="sc-vide">
        <Icone nom="calques" taille="grande" />
        <p class="sc-vide__titre">Aucune compétence à afficher</p>
        <p>Le référentiel est vide ou n'a pas pu être chargé.</p>
    </div>

</div>

</template>
