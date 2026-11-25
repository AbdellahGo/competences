<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../../lib/supabase'

const realisations = ref([])
const chargement = ref(true)
const erreur = ref('')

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

        <table v-else>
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
                        <RouterLink :to="{ name: 'modifier-realisation', params: { id: realisation.id_situation } }">
                            Modifier
                        </RouterLink>
                        <button onclick="supprimerRealisation({{ realisation.id_situation }})">Supprimer</button>
                    </td>
                </tr>
                <tr v-if="realisations.length === 0">
                    <td colspan="7">Aucune réalisation trouvée.</td>
                </tr>
            </tbody>
        </table>
    </div>
</template>