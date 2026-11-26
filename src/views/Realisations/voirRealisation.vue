<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { supabase } from '../../lib/supabase'
import Icone from '@/components/Icone.vue'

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
        <div class="sc-entete-page">
            <div>
                <p class="sc-surtitre">Réalisation<template v-if="realisation"> · {{ realisation.type }}</template></p>
                <h1 class="sc-h1">{{ realisation ? realisation.nom : 'Détail de la réalisation' }}</h1>
            </div>

            <RouterLink
                v-if="realisation"
                class="sc-btn sc-btn--contour"
                :to="{ name: 'modifier-realisation', params: { id: realisation.id_situation } }"
            >
                <Icone nom="crayon" />
                Modifier
            </RouterLink>
        </div>

        <p v-if="chargement" class="sc-texte-2">Chargement de la réalisation…</p>

        <div v-else-if="erreur" class="sc-alerte sc-alerte--erreur" role="alert">
            <Icone nom="erreur" />
            <div>{{ erreur }}</div>
        </div>

        <div v-else-if="realisation" class="sc-pile sc-pile--large">

            <!-- Informations -->
            <section class="sc-carte">
                <div class="sc-carte__entete">
                    <h2 class="sc-h3">Informations</h2>
                    <span class="sc-tag" :class="realisation.type === 'Professionnelle' ? 'sc-tag--bleu' : 'sc-tag--ambre'">
                        {{ realisation.type }}
                    </span>
                </div>

                <dl class="sc-details">
                    <dt>Description</dt>
                    <dd>{{ realisation.description }}</dd>

                    <dt>Début</dt>
                    <dd class="sc-code">{{ realisation.date_debut }}</dd>

                    <dt>Fin</dt>
                    <dd :class="realisation.date_fin ? 'sc-code' : 'sc-texte-2'">{{ realisation.date_fin || 'Non renseignée' }}</dd>

                    <dt>Source</dt>
                    <dd :class="{ 'sc-texte-2': !realisation.source }">{{ realisation.source || 'Non renseignée' }}</dd>
                </dl>
            </section>

            <!-- Compétences associées -->
            <section class="sc-pile">
                <div class="sc-entete-section">
                    <h2 class="sc-h3">Compétences associées</h2>
                    <span class="sc-tag">{{ competencesAvecCategories.length }} compétence(s)</span>
                </div>

                <div v-if="competencesAvecCategories.length === 0" class="sc-vide">
                    <Icone nom="calques" taille="grande" />
                    <p class="sc-vide__titre">Aucune compétence associée</p>
                    <p>Modifiez la réalisation pour la relier à des compétences.</p>
                </div>

                <div v-else class="sc-tableau-cadre">
                    <table class="sc-tableau">
                        <thead>
                            <tr>
                                <th class="sc-tableau__col-code">Code</th>
                                <th>Compétence</th>
                                <th>Catégorie</th>
                                <th>Bloc</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="competence in competencesAvecCategories" :key="competence.id_competence">
                                <td><span class="sc-comp" :class="'sc-comp--b' + String(competence.code).charAt(0)">{{ competence.code }}</span></td>
                                <td>{{ competence.nom }}</td>
                                <td class="sc-texte-2">{{ competence.categorieCode }} {{ competence.categorieNom }}</td>
                                <td class="sc-texte-2">{{ competence.blocCode }} {{ competence.blocNom }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    </div>
</template>
