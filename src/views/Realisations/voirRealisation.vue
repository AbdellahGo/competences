<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { supabase } from '../../lib/supabase'

// Récupère l'ID de la réalisation depuis les paramètres de l'URL
const route = useRoute()

// Données récupérées pour cette page et état affiché pendant les appels Supabase.
const realisation = ref(null)
const competences = ref([])
const categories = ref([])
const chargement = ref(true)
const erreur = ref('')

// Ajoute à chaque compétence sa catégorie et le bloc parent de cette catégorie.
// Dans la table categorie, id_categorie1 référence la catégorie de niveau supérieur.
const competencesAvecCategories = computed(() => {
    const resultat = competences.value.map((competence) => {
        const categorie = categories.value.find(
            (item) => item.id_categorie === competence.id_categorie
        )

        let categorieCode = ''
        let categorieNom = 'Catégorie inconnue'
        let blocCode = ''
        let blocNom = ''

        if (categorie) {
            categorieCode = categorie.code
            categorieNom = categorie.nom

            if (categorie.id_categorie1 !== null) {
                const bloc = categories.value.find(
                    (item) => item.id_categorie === categorie.id_categorie1
                )

                if (bloc) {
                    blocCode = bloc.code
                    blocNom = bloc.nom
                }
            }
        }

        return {
            ...competence,
            categorieCode,
            categorieNom,
            blocCode,
            blocNom
        }
    })

    // Le tri numérique conserve l'ordre attendu des codes (par exemple 1.2 avant 1.10).
    resultat.sort((a, b) => {
        if (!a.code) return 1
        if (!b.code) return -1
        return a.code.localeCompare(b.code, undefined, { numeric: true })
    })

    return resultat
})

onMounted(async () => {
    // Vérifie la session avant de charger une réalisation appartenant à l'utilisateur.
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError) {
        erreur.value = 'Impossible de vérifier votre session : ' + authError.message
        chargement.value = false
        return
    }

    if (!authData.user) {
        erreur.value = 'Aucun utilisateur connecté.'
        chargement.value = false
        return
    }

    // L'ID vient du paramètre :id défini sur la route Vue Router.
    // Le filtre id_utilisateur empêche d'afficher la réalisation d'un autre collaborateur.
    const { data: situationData, error: situationError } = await supabase
        .from('situation')
        .select('*')
        .eq('id_situation', route.params.id)
        .eq('id_utilisateur', authData.user.id)
        .maybeSingle()

    if (situationError) {
        erreur.value = 'Impossible de charger la réalisation : ' + situationError.message
        chargement.value = false
        return
    }

    if (!situationData) {
        erreur.value = 'Réalisation introuvable.'
        chargement.value = false
        return
    }

    realisation.value = situationData

    // valider relie une réalisation (situation) aux compétences qui lui sont associées.
    const { data: liaisons, error: liaisonsError } = await supabase
        .from('valider')
        .select('id_competence')
        .eq('id_situation', situationData.id_situation)

    if (liaisonsError) {
        erreur.value = 'Impossible de charger les compétences associées : ' + liaisonsError.message
        chargement.value = false
        return
    }

    if (liaisons.length > 0) {
        // Récupère uniquement les compétences trouvées dans les liaisons de cette réalisation.
        const idsCompetences = liaisons.map((liaison) => liaison.id_competence)

        const { data: competencesData, error: competencesError } = await supabase
            .from('competence')
            .select('*')
            .in('id_competence', idsCompetences)

        if (competencesError) {
            erreur.value = 'Impossible de charger les compétences : ' + competencesError.message
            chargement.value = false
            return
        }

        competences.value = competencesData

        // Les catégories servent à afficher le libellé et le bloc parent de chaque compétence.
        const { data: categoriesData, error: categoriesError } = await supabase
            .from('categorie')
            .select('*')

        if (categoriesError) {
            erreur.value = 'Impossible de charger les catégories : ' + categoriesError.message
            chargement.value = false
            return
        }

        categories.value = categoriesData
    }

    chargement.value = false
})
</script>

<template>
    <div>
        <RouterLink to="/collaborateur/realisations">Retour aux réalisations</RouterLink><br>
        <RouterLink v-if="realisation" :to="{ name: 'modifier-realisation', params: { id: realisation.id_situation } }">
            Modifier
        </RouterLink>
        <h1>Détail de la réalisation</h1>

        <p v-if="chargement">Chargement de la réalisation...</p>
        <p v-else-if="erreur">{{ erreur }}</p>

        <section v-else-if="realisation">
            <h2>{{ realisation.nom }}</h2>

            <dl>
                <dt>Type</dt>
                <dd>{{ realisation.type }}</dd>

                <dt>Description</dt>
                <dd>{{ realisation.description }}</dd>

                <dt>Date de début</dt>
                <dd>{{ realisation.date_debut }}</dd>

                <dt>Date de fin</dt>
                <dd>{{ realisation.date_fin || 'Non renseignée' }}</dd>

                <dt>Source</dt>
                <dd>{{ realisation.source || 'Non renseignée' }}</dd>
            </dl>

            <h2>Compétences associées</h2>

            <p v-if="competencesAvecCategories.length === 0">
                Aucune compétence associée à cette réalisation.
            </p>

            <table v-else>
                <thead>
                    <tr>
                        <th>Code</th>
                        <th>Compétence</th>
                        <th>Catégorie</th>
                        <th>Bloc</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="competence in competencesAvecCategories" :key="competence.id_competence">
                        <td>{{ competence.code }}</td>
                        <td>{{ competence.nom }}</td>
                        <td>{{ competence.categorieCode }} {{ competence.categorieNom }}</td>
                        <td>{{ competence.blocCode }} {{ competence.blocNom }}</td>
                    </tr>
                </tbody>
            </table>
        </section>
    </div>
</template>
