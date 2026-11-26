<script setup>

import { ref, reactive, onMounted, computed, watch } from 'vue'
import { supabase } from '../lib/supabase'

//////////////////////////////////////////////////////////////////////////////////////////////////// variables

// Initialisation des variables
const listeCompetences = ref([])
const listeCompetencesEf = ref([])
const competenceSelectionne = ref('')
let resetB = document.getElementById('resetB')

//////////////////////////////////////////////////////////////////////////////////////////////////// fonction à l'initialisation de la page

// On utilise onMounted pour exécuter le code au chargement de la page
onMounted(async () => {

    // Récupération des variables utilisateurs
    const {data:authData,error:authError} = await supabase.auth.getUser()
    // Récupération des compétences
    const { data : compData, error : compError } = await supabase
        .from('competence')
        .select('*')
    if (!compError) listeCompetences.value = compData
    // Récupération des compétences ayant une réalisation attitrée
    const { data : compEData, error: compEError} = await supabase
        .from('competence')
        .select('*')
    if (!compEError) listeCompetences.value = compEData

})

//////////////////////////////////////////////////////////////////////////////////////////////////// Patie filtrage (computed)

// Gestion de l'input des compétences pour ajouter le menu déroulant lors de l'ajout de caractères dans la zone de texte
const suggestionsCompetences = computed (() => {
    if (!competenceSelectionne.value) return []

    const recherche = normaliser(competenceSelectionne.value)
    return listeCompetences.value.filter(comp =>
        normaliser(comp.nom).includes(recherche)
    )
})

//////////////////////////////////////////////////////////////////////////////////////////////////// Fonctions utiles

// Fonction pour introduire le filtrage par compétence avec insertion automatique de la catégorie et du bloc
function choisirCompetence(comp) {
    competenceSelectionne.value = comp.nom
}

// Fonction qui permet de faire correspondre les normes d'encodages, faisant fonctionner la recherche quand il y a un accent dans la compétence
function normaliser(string) {
    return string
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function resetCompS() {
    competenceSelectionne.value = ""
}

</script>

<template>

<div class="inputComp">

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
                <th>Nombre de réalisations</th>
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