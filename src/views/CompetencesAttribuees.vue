<script setup>

import { ref, onMounted, computed, watch } from 'vue'
import { supabase } from '../lib/supabase'
import Icone from '../components/Icone.vue'

//////////////////////////////////////////////////////////////////////////////////////////////////// variables

const listeCompetences = ref([])
const listeCategories = ref([])
const blocSelectionne = ref('')
const categorieSelectionne = ref('')
const categoriesOuvertes = ref([])
const competenceSelectionne = ref('')
const chargement = ref(true)
const erreurChargement = ref('')
const nbCompetencesAttendues = ref(0)

//////////////////////////////////////////////////////////////////////////////////////////////////// fonction à l'initialisation de la page

onMounted(async () => {

    // Récupération de l'utilisateur connecté
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData?.user) {
        erreurChargement.value = 'Session introuvable, reconnectez-vous.'
        chargement.value = false
        return
    }

    // Les trois requêtes en parallèle
    const [resComp, resCat, resVal] = await Promise.all([
        // Compétences attendues
        supabase.from('competence')
            .select('id_competence, code, nom, id_categorie')
            .eq('attendue', true)
            .order('code'),
        // Catégories
        supabase.from('categorie')
            .select('*')
            .order('code'),
        // Compétences déjà validées par l'utilisateur via ses réalisations
        supabase.from('valider')
            .select('id_competence, situation!inner(id_utilisateur)')
            .eq('situation.id_utilisateur', authData.user.id)
    ])

    if (resComp.error || resCat.error || resVal.error) {
        console.error(resComp.error?.message || resCat.error?.message || resVal.error?.message)
        erreurChargement.value = 'Impossible de récupérer les compétences attribuées.'
    } else {
        const idsValidees = new Set(resVal.data.map(v => v.id_competence))

        nbCompetencesAttendues.value = resComp.data.length
        // On ne garde que les compétences attendues pas encore validées
        listeCompetences.value = resComp.data.filter(c => !idsValidees.has(c.id_competence))
        listeCategories.value = resCat.data
        categoriesOuvertes.value = [...new Set(listeCompetences.value.map(c => c.id_categorie))]
    }

    chargement.value = false
})

//////////////////////////////////////////////////////////////////////////////////////////////////// Partie filtrage (computed)

// Catégories qui contiennent au moins une compétence attendue
const SousCategories = computed(() => {
    const idsUtilises = new Set(listeCompetences.value.map(c => c.id_categorie))
    return listeCategories.value.filter(item => item.id_categorie1 !== null && idsUtilises.has(item.id_categorie))
})

// Blocs qui contiennent au moins une catégorie utilisée
const listeBlocs = computed(() => {
    const idsBlocs = new Set(SousCategories.value.map(c => c.id_categorie1))
    return listeCategories.value.filter(item => item.id_categorie1 === null && idsBlocs.has(item.id_categorie))
})

// Catégories proposées dans la liste déroulante (limitées au bloc choisi)
const categoriesFiltre = computed(() => {
    if (!blocSelectionne.value) return SousCategories.value
    return SousCategories.value.filter(c => c.id_categorie1 === blocSelectionne.value)
})

const blocsAffiches = computed(() => {
    if (categorieSelectionne.value) {
        const cat = listeCategories.value.find(c => c.id_categorie === categorieSelectionne.value)
        return listeBlocs.value.filter(b => b.id_categorie === cat?.id_categorie1)
    }
    if (blocSelectionne.value) {
        return listeBlocs.value.filter(b => b.id_categorie === blocSelectionne.value)
    }
    return listeBlocs.value
})

const suggestionsCompetences = computed(() => {
    if (!competenceSelectionne.value) return []
    if (listeCompetences.value.some(comp => comp.nom === competenceSelectionne.value)) return []

    const recherche = normaliser(competenceSelectionne.value)
    return listeCompetences.value.filter(comp => normaliser(comp.nom).includes(recherche))
})

//////////////////////////////////////////////////////////////////////////////////////////////////// Fonctions utiles

function getCategoriesDuBloc(idBloc) {
    return SousCategories.value.filter(cat => {
        const appartientAuBloc = cat.id_categorie1 === idBloc
        const correspondAuFiltre = !categorieSelectionne.value || cat.id_categorie === categorieSelectionne.value
        return appartientAuBloc && correspondAuFiltre
    })
}

function getCompetencesDeCategorie(idCat) {
    const recherche = normaliser(competenceSelectionne.value || '')
    return listeCompetences.value.filter(comp =>
        comp.id_categorie === idCat && (!recherche || normaliser(comp.nom).includes(recherche))
    )
}

function toggleCategorie(idCat) {
    if (categoriesOuvertes.value.includes(idCat)) {
        categoriesOuvertes.value = categoriesOuvertes.value.filter(id => id !== idCat)
    } else {
        categoriesOuvertes.value.push(idCat)
    }
}

function choisirCompetence(comp) {
    competenceSelectionne.value = comp.nom
    categorieSelectionne.value = comp.id_categorie
    if (!categoriesOuvertes.value.includes(comp.id_categorie)) {
        categoriesOuvertes.value.push(comp.id_categorie)
    }
}

function resetCompS() {
    blocSelectionne.value = ''
    categorieSelectionne.value = ''
    competenceSelectionne.value = ''
    categoriesOuvertes.value = [...new Set(listeCompetences.value.map(c => c.id_categorie))]
}

function normaliser(string) {
    return String(string)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
}

//////////////////////////////////////////////////////////////////////////////////////////////////// Observateurs d'évènements

watch(blocSelectionne, () => {
    categorieSelectionne.value = ''
    competenceSelectionne.value = ''
})

</script>

<template>

<div class="sc-entete-page">
    <div>
        <p class="sc-surtitre">Compétences</p>
        <h1 class="sc-h1">Compétences attribuées</h1>
        <p class="sc-texte-2">Retrouvez les compétences attendues par les RH que vous n'avez pas encore validées dans une réalisation.</p>
    </div>
    <span class="sc-tag sc-tag--bleu">
        {{ listeCompetences.length }} restante(s) sur {{ nbCompetencesAttendues }}
    </span>
</div>

<div class="sc-pile sc-pile--large">

    <!-- Filtres -->
    <section class="sc-carte">
        <div class="sc-carte__entete">
            <h2 class="sc-h3">Filtres</h2>
            <button type="button" class="sc-btn sc-btn--discret sc-btn--petit" @click="resetCompS">
                <Icone nom="croix" />
                Réinitialiser
            </button>
        </div>

        <div class="sc-grille">
            <div class="sc-champ">
                <label class="sc-label" for="AttBloc">Bloc</label>
                <select class="sc-input" id="AttBloc" v-model="blocSelectionne">
                    <option value="">Tous les blocs</option>
                    <option v-for="bloc in listeBlocs" :key="bloc.id_categorie" :value="bloc.id_categorie">{{ bloc.code }} - {{ bloc.nom }}</option>
                </select>
            </div>

            <div class="sc-champ">
                <label class="sc-label" for="AttCate">Catégorie</label>
                <select class="sc-input" id="AttCate" v-model="categorieSelectionne">
                    <option value="">Toutes les catégories</option>
                    <option v-for="SousCat in categoriesFiltre" :key="SousCat.id_categorie" :value="SousCat.id_categorie">{{ SousCat.code }} - {{ SousCat.nom }}</option>
                </select>
            </div>

            <div class="sc-champ">
                <label class="sc-label" for="AttRecherche">Compétence</label>
                <div class="sc-suggestions-cadre">
                    <div class="sc-input-icone">
                        <Icone nom="recherche" />
                        <input class="sc-input" id="AttRecherche" type="text" v-model="competenceSelectionne" placeholder="Entrez une compétence" autocomplete="off">
                    </div>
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

    <!-- Erreur -->
    <div v-if="erreurChargement" class="sc-alerte sc-alerte--erreur" role="alert">
        <Icone nom="erreur" />
        <div>{{ erreurChargement }}</div>
    </div>

    <!-- Chargement -->
    <p v-else-if="chargement" class="sc-texte-2">Chargement des compétences…</p>

    <!-- Aucune compétence attendue définie -->
    <div v-else-if="nbCompetencesAttendues === 0" class="sc-vide">
        <Icone nom="cible" taille="grande" />
        <p class="sc-vide__titre">Aucune compétence attribuée</p>
        <p>Les RH ne vous ont attribué aucune compétence attendue pour le moment.</p>
        <RouterLink class="sc-btn sc-btn--contour sc-btn--petit" to="/collaborateur">
            Retour au tableau de bord
        </RouterLink>
    </div>

    <!-- Toutes les compétences attendues sont validées -->
    <div v-else-if="listeCompetences.length === 0" class="sc-vide">
        <Icone nom="valide" taille="grande" />
        <p class="sc-vide__titre">Toutes vos compétences attendues sont validées</p>
        <p>Vous avez mobilisé les {{ nbCompetencesAttendues }} compétence(s) attendue(s) dans vos réalisations.</p>
        <RouterLink class="sc-btn sc-btn--contour sc-btn--petit" to="/collaborateur/SuiviCompetence">
            Voir mon suivi
        </RouterLink>
    </div>

    <!-- Un tableau par bloc -->
    <template v-else>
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
    </template>

</div>

</template>
