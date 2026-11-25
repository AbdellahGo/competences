<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../../lib/supabase'

const realisations = ref([])
const chargement = ref(true)
const erreur = ref('')

// --------------------------------------- Suppression ---------------------------------------
const erreurSuppression = ref('')
const suppressionEnCours = ref(false)

const supprimerRealisation = async (realisation) => {
    // Demande une confirmation avant toute suppression définitive.
    const confirmation = window.confirm(
        'Voulez-vous vraiment supprimer la réalisation "' + realisation.nom + '" ?'
    )

    if (!confirmation) {
        return
    }

    erreurSuppression.value = ''
    suppressionEnCours.value = true

    // Vérifie la session, puis confirme que la réalisation appartient à l'utilisateur connecté.
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError) {
        erreurSuppression.value = 'Impossible de vérifier votre session : ' + authError.message
        suppressionEnCours.value = false
        return
    }

    if (!authData.user) {
        erreurSuppression.value = 'Aucun utilisateur connecté.'
        suppressionEnCours.value = false
        return
    }

    const { data: realisationVerifiee, error: verificationError } = await supabase
        .from('situation')
        .select('id_situation')
        .eq('id_situation', realisation.id_situation)
        .eq('id_utilisateur', authData.user.id)
        .maybeSingle()

    if (verificationError) {
        erreurSuppression.value =
            'Impossible de vérifier la réalisation : ' + verificationError.message
        suppressionEnCours.value = false
        return
    }

    if (!realisationVerifiee) {
        erreurSuppression.value =
            'Cette réalisation est introuvable ou ne vous appartient pas.'
        suppressionEnCours.value = false
        return
    }

    // Supprime d'abord les associations pour respecter les clés étrangères éventuelles.
    const { error: liaisonsError } = await supabase
        .from('valider')
        .delete()
        .eq('id_situation', realisationVerifiee.id_situation)

    if (liaisonsError) {
        erreurSuppression.value =
            'Impossible de supprimer les compétences associées : ' + liaisonsError.message
        suppressionEnCours.value = false
        return
    }

    // Le filtre par utilisateur complète les règles RLS côté base de données.
    const { data: realisationSupprimee, error: suppressionError } = await supabase
        .from('situation')
        .delete()
        .eq('id_situation', realisationVerifiee.id_situation)
        .eq('id_utilisateur', authData.user.id)
        .select('id_situation')
        .maybeSingle()

    if (suppressionError) {
        erreurSuppression.value =
            'Les compétences ont été retirées, mais la réalisation n’a pas pu être supprimée : ' +
            suppressionError.message
        suppressionEnCours.value = false
        return
    }

    if (!realisationSupprimee) {
        erreurSuppression.value =
            'Les compétences ont été retirées, mais la réalisation n’a pas été supprimée.'
        suppressionEnCours.value = false
        return
    }

    // Retire la ligne du tableau uniquement après confirmation de la suppression en base.
    realisations.value = realisations.value.filter(
        (item) => item.id_situation !== realisationSupprimee.id_situation
    )
    suppressionEnCours.value = false
}

// --------------------------------------- Affichage ---------------------------------------

onMounted(async () => {
    // Récupère les informations de l'utilisateur actuellement connecté
    const { data: authData, error: authError } = await supabase.auth.getUser()

    // Si une erreur survient lors de la récupération de l'utilisateur ou si aucun utilisateur n'est connecté,
    // on affiche un message d'erreur et on arrête le chargement.
    if (authError) {
        erreur.value = 'Impossible de vérifier votre session : ' + authError.message
        chargement.value = false
        return
    }

    // Si aucun utilisateur n'est connecté, on affiche un message d'erreur et on arrête le chargement.
    if (!authData.user) {
        erreur.value = 'Aucun utilisateur connecté.'
        chargement.value = false
        return
    }

    // Récupère toutes les réalisations associées à l'utilisateur connecté
    const { data, error } = await supabase
        .from('situation')
        .select('*')
        .eq('id_utilisateur', authData.user.id)

    // Si il y a une erreur lors de la récupération des réalisations.
    if (error) {
        erreur.value = 'Impossible de charger les réalisations : ' + error.message
        chargement.value = false
        return
    }

    // Si tout se passe bien, on stocke les réalisations récupérées et on arrête le chargement.
    realisations.value = data
    chargement.value = false
})
</script>

<template>
    <div>
        <RouterLink to="/collaborateur">Retour</RouterLink>
        <h1>Réalisations</h1>
        <RouterLink to="/collaborateur/newrealisations">Nouvelle réalisation</RouterLink>

        <p v-if="chargement">Chargement des réalisations...</p>
        <p v-else-if="erreur">{{ erreur }}</p>

        <div v-else>
            <p v-if="erreurSuppression">{{ erreurSuppression }}</p>

            <table>
                <thead>
                    <tr>
                        <th>Nom</th>
                        <th>Type</th>
                        <th>Description</th>
                        <th>Date de début</th>
                        <th>Date de fin</th>
                        <th>Source</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="realisation in realisations" :key="realisation.id_situation">
                        <td>{{ realisation.nom }}</td>
                        <td>{{ realisation.type }}</td>
                        <td>{{ realisation.description }}</td>
                        <td>{{ realisation.date_debut }}</td>
                        <td>{{ realisation.date_fin }}</td>
                        <td>{{ realisation.source }}</td>
                        <td>
                            <RouterLink :to="{ name: 'voir-realisation', params: { id: realisation.id_situation } }">
                                Voir les détails
                            </RouterLink>
                            <RouterLink
                                :to="{ name: 'modifier-realisation', params: { id: realisation.id_situation } }">
                                Modifier
                            </RouterLink>
                            <button type="button" :disabled="suppressionEnCours"
                                @click="supprimerRealisation(realisation)">
                                Supprimer
                            </button>
                        </td>
                    </tr>
                    <tr v-if="realisations.length === 0">
                        <td colspan="7">Aucune réalisation trouvée.</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</template>