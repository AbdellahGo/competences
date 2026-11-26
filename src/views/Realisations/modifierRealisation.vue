<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { supabase } from '../../lib/supabase'

const route = useRoute()
const router = useRouter()

const utilisateur = ref(null)
const realisation = ref(null)
const listeCompetences = ref([])
const listeCategories = ref([])
const competencesInitiales = ref([])
const chargement = ref(true)
const enregistrement = ref(false)
const erreurChargement = ref('')
const erreurEnregistrement = ref('')

const recherche = ref('')
const blocSelectionne = ref('')
const categorieSelectionnee = ref('')

// Le formulaire commence vide, puis reçoit les valeurs de la réalisation chargée.
const form = reactive({
    type: '',
    nom: '',
    description: '',
    date_debut: '',
    date_fin: '',
    source: '',
    competencesSelect: []
})

// Changer de bloc réinitialise le filtre de catégorie pour éviter une sélection incohérente.
watch(blocSelectionne, () => {
    categorieSelectionnee.value = ''
})

const listeBlocsPrincipaux = computed(() => {
    return listeCategories.value.filter((categorie) => categorie.id_categorie1 === null)
})

const listeSousCategories = computed(() => {
    let resultat = listeCategories.value.filter((categorie) => categorie.id_categorie1 !== null)

    if (blocSelectionne.value !== '') {
        resultat = resultat.filter(
            (categorie) => categorie.id_categorie1 === blocSelectionne.value
        )
    }

    return resultat
})

// Ajoute les informations de catégorie aux compétences pour la recherche et l'affichage.
const competencesFiltrees = computed(() => {
    let resultat = listeCompetences.value.map((competence) => {
        const sousCategorie = listeCategories.value.find(
            (categorie) => categorie.id_categorie === competence.id_categorie
        )

        let codeSousCategorie = ''
        let nomSousCategorie = 'Non classée'
        let idBlocParent = null

        if (sousCategorie) {
            codeSousCategorie = sousCategorie.code
            nomSousCategorie = sousCategorie.nom

            if (sousCategorie.id_categorie1 !== null) {
                idBlocParent = sousCategorie.id_categorie1
            }
        }

        return {
            ...competence,
            code_sous_categorie: codeSousCategorie,
            nom_sous_categorie: nomSousCategorie,
            id_bloc_parent: idBlocParent
        }
    })

    if (categorieSelectionnee.value !== '') {
        resultat = resultat.filter(
            (competence) => competence.id_categorie === categorieSelectionnee.value
        )
    } else if (blocSelectionne.value !== '') {
        resultat = resultat.filter(
            (competence) => competence.id_bloc_parent === blocSelectionne.value
        )
    }

    if (recherche.value !== '') {
        const terme = recherche.value.toLowerCase()
        resultat = resultat.filter((competence) => {
            let code = ''
            let nom = ''
            let categorie = ''

            if (competence.code) {
                code = competence.code.toLowerCase()
            }

            if (competence.nom) {
                nom = competence.nom.toLowerCase()
            }

            if (competence.nom_sous_categorie) {
                categorie = competence.nom_sous_categorie.toLowerCase()
            }

            return code.includes(terme) || nom.includes(terme) || categorie.includes(terme)
        })
    }

    // Le tri numérique place les codes dans l'ordre attendu (1.2 avant 1.10).
    resultat.sort((a, b) => {
        if (!a.code) return 1
        if (!b.code) return -1
        return a.code.localeCompare(b.code, undefined, { numeric: true })
    })

    return resultat
})

// Charge la réalisation, ses compétences existantes et les référentiels du formulaire.
onMounted(async () => {
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError) {
        erreurChargement.value = 'Impossible de vérifier votre session : ' + authError.message
        chargement.value = false
        return
    }

    if (!authData.user) {
        erreurChargement.value = 'Aucun utilisateur connecté.'
        chargement.value = false
        return
    }

    utilisateur.value = authData.user

    // Le filtre par utilisateur limite l'édition aux réalisations du collaborateur connecté.
    const { data: situationData, error: situationError } = await supabase
        .from('situation')
        .select('*')
        .eq('id_situation', route.params.id)
        .eq('id_utilisateur', utilisateur.value.id)
        .maybeSingle()

    if (situationError) {
        erreurChargement.value = 'Impossible de charger la réalisation : ' + situationError.message
        chargement.value = false
        return
    }

    if (!situationData) {
        erreurChargement.value = 'Réalisation introuvable.'
        chargement.value = false
        return
    }

    realisation.value = situationData

    const { data: categoriesData, error: categoriesError } = await supabase
        .from('categorie')
        .select('*')

    if (categoriesError) {
        erreurChargement.value = 'Impossible de charger les catégories : ' + categoriesError.message
        chargement.value = false
        return
    }

    listeCategories.value = categoriesData

    const { data: competencesData, error: competencesError } = await supabase
        .from('competence')
        .select('*')

    if (competencesError) {
        erreurChargement.value = 'Impossible de charger les compétences : ' + competencesError.message
        chargement.value = false
        return
    }

    listeCompetences.value = competencesData

    // La table valider contient les compétences déjà associées à cette réalisation.
    const { data: liaisons, error: liaisonsError } = await supabase
        .from('valider')
        .select('id_competence')
        .eq('id_situation', situationData.id_situation)

    if (liaisonsError) {
        erreurChargement.value = 'Impossible de charger les compétences associées : ' + liaisonsError.message
        chargement.value = false
        return
    }

    competencesInitiales.value = liaisons.map((liaison) => liaison.id_competence)

    // Ces valeurs alimentent les champs avant que le formulaire soit affiché.
    form.type = situationData.type
    form.nom = situationData.nom
    form.description = situationData.description
    form.date_debut = ''
    if (situationData.date_debut) {
        form.date_debut = String(situationData.date_debut).slice(0, 10)
    }

    form.date_fin = ''
    if (situationData.date_fin) {
        form.date_fin = String(situationData.date_fin).slice(0, 10)
    }

    form.source = situationData.source || ''
    form.competencesSelect = [...competencesInitiales.value]

    chargement.value = false
})

const enregistrerModifications = async () => {
    erreurEnregistrement.value = ''

    if (form.competencesSelect.length === 0) {
        erreurEnregistrement.value = 'Sélectionnez au moins une compétence.'
        return
    }

    enregistrement.value = true

    // Met à jour la ligne existante ; aucun nouvel enregistrement n'est créé ici.
    const { data: situationMiseAJour, error: situationError } = await supabase
        .from('situation')
        .update({
            type: form.type,
            nom: form.nom,
            description: form.description,
            date_debut: form.date_debut,
            date_fin: form.date_fin || null,
            source: form.source || null
        })
        .eq('id_situation', route.params.id)
        .eq('id_utilisateur', utilisateur.value.id)
        .select('id_situation')
        .maybeSingle()

    if (situationError) {
        erreurEnregistrement.value = 'Impossible de modifier la réalisation : ' + situationError.message
        enregistrement.value = false
        return
    }

    if (!situationMiseAJour) {
        erreurEnregistrement.value = 'La réalisation est introuvable ou vous ne pouvez pas la modifier.'
        enregistrement.value = false
        return
    }

    // Compare les sélections pour ne créer que les nouveaux liens et supprimer les liens retirés.
    const competencesAAjouter = form.competencesSelect.filter(
        (idCompetence) => !competencesInitiales.value.includes(idCompetence)
    )

    if (competencesAAjouter.length > 0) {
        const nouvellesLiaisons = competencesAAjouter.map((idCompetence) => ({
            id_situation: situationMiseAJour.id_situation,
            id_competence: idCompetence
        }))

        const { error: ajoutLiaisonsError } = await supabase
            .from('valider')
            .insert(nouvellesLiaisons)

        if (ajoutLiaisonsError) {
            erreurEnregistrement.value =
                'La réalisation a été modifiée, mais l’ajout de compétences a échoué : ' +
                ajoutLiaisonsError.message
            enregistrement.value = false
            return
        }

        competencesInitiales.value = [
            ...competencesInitiales.value,
            ...competencesAAjouter
        ]
    }

    const competencesARetirer = competencesInitiales.value.filter(
        (idCompetence) => !form.competencesSelect.includes(idCompetence)
    )

    if (competencesARetirer.length > 0) {
        const { error: suppressionLiaisonsError } = await supabase
            .from('valider')
            .delete()
            .eq('id_situation', situationMiseAJour.id_situation)
            .in('id_competence', competencesARetirer)

        if (suppressionLiaisonsError) {
            erreurEnregistrement.value =
                'La réalisation a été modifiée, mais la suppression de compétences a échoué : ' +
                suppressionLiaisonsError.message
            enregistrement.value = false
            return
        }
    }

    enregistrement.value = false
    await router.push({
        name: 'voir-realisation',
        params: { id: situationMiseAJour.id_situation }
    })
}
</script>

<template>
    <div>
        <RouterLink to="/collaborateur/realisations">Retour aux réalisations</RouterLink>
        <h1>Modifier une réalisation</h1>

        <div v-if="chargement">Chargement de la réalisation...</div>
        <div v-else-if="erreurChargement">{{ erreurChargement }}</div>

        <form v-else-if="realisation" @submit.prevent="enregistrerModifications">
            <h2>{{ realisation.nom }}</h2>

            <div v-if="erreurEnregistrement">{{ erreurEnregistrement }}</div>

            <div>
                <label><strong>1. Type de réalisation *</strong></label><br />
                <input type="radio" value="Professionnelle" v-model="form.type" required />
                Professionnelle
                <input type="radio" value="Personnelle" v-model="form.type" required />
                Personnelle
            </div>
            <br />

            <div>
                <label><strong>2. Nom de la réalisation *</strong></label><br />
                <input type="text" v-model="form.nom" required />
            </div>
            <br />

            <div>
                <label><strong>3. Description *</strong></label><br />
                <textarea v-model="form.description" rows="4" required></textarea>
            </div>
            <br />

            <div>
                <label><strong>4. Date de début *</strong></label>
                <input type="date" v-model="form.date_debut" required />
                <label><strong>Date de fin</strong></label>
                <input type="date" v-model="form.date_fin" />
            </div>
            <br />

            <div>
                <label><strong>5. Source</strong></label><br />
                <input type="text" v-model="form.source" />
            </div>
            <br />

            <div>
                <label><strong>6. Compétences mobilisées *</strong></label><br />

                <div>
                    <label>Rechercher une compétence</label><br />
                    <input
                        type="text"
                        v-model="recherche"
                        placeholder="Rechercher par code, nom ou catégorie"
                    />
                </div>

                <div>
                    <label>Filtrer par bloc</label>
                    <select v-model="blocSelectionne">
                        <option value="">Tous les blocs</option>
                        <option
                            v-for="bloc in listeBlocsPrincipaux"
                            :key="bloc.id_categorie"
                            :value="bloc.id_categorie"
                        >
                            Bloc {{ bloc.code }} : {{ bloc.nom }}
                        </option>
                    </select>

                    <label>Filtrer par catégorie</label>
                    <select v-model="categorieSelectionnee">
                        <option value="">Toutes les catégories</option>
                        <option
                            v-for="categorie in listeSousCategories"
                            :key="categorie.id_categorie"
                            :value="categorie.id_categorie"
                        >
                            {{ categorie.code }} - {{ categorie.nom }}
                        </option>
                    </select>
                </div>

                <div v-if="competencesFiltrees.length === 0">
                    Aucune compétence ne correspond à ces filtres.
                </div>

                <div
                    v-for="competence in competencesFiltrees"
                    :key="competence.id_competence"
                >
                    <label>
                        <input
                            type="checkbox"
                            :value="competence.id_competence"
                            v-model="form.competencesSelect"
                        />
                        <strong>{{ competence.code }}</strong> - {{ competence.nom }}
                        ({{ competence.code_sous_categorie }}
                        {{ competence.nom_sous_categorie }})
                    </label>
                </div>
            </div>
            <br />
            <hr />

            <div>
                <button type="submit" :disabled="enregistrement">
                    <span v-if="enregistrement">Enregistrement...</span>
                    <span v-else>Enregistrer les modifications</span>
                </button>
            </div>
        </form>
    </div>
</template>