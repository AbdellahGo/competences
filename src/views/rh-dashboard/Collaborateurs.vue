<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { supabase } from '@/lib/supabase'

import RhSideBar from '@/components/RhSideBar.vue'
import RhNavBar from '@/components/RhNavBar.vue'

// États de la page
const search = ref('')
const selectedFilter = ref('all')
const currentPage = ref(1)
const pageSize = ref(5)

const isLoading = ref(true)
const errorMessage = ref('')

const collaborators = ref([])

const colors = [
    '#eadcff',
    '#ccf5ee',
    '#ffe4c4',
    '#fce0eb',
    '#dce5ff'
]

// 1. Formatage du nom

const formatName = (name) => {
    return name
        .replace(/[._-]/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map(word =>
            word.charAt(0).toUpperCase() +
            word.slice(1).toLowerCase()
        )
        .join(' ')
}

// Récupérer le nom et le prénom
const getCollaboratorName = (user) => {
    const nom = user.nom?.trim() || ''
    const prenom = user.prenom?.trim() || ''

    if (nom || prenom) {
        return `${prenom} ${nom}`.trim()
    }

    // Si aucun nom n'existe, utiliser l'email
    if (user.email) {
        return formatName(user.email.split('@')[0])
    }

    return 'Collaborateur'
}

// 2. Génération des initiales

const getInitials = (name) => {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join('')
}

// 3. Récupération des collaborateurs

const getCollaborators = async () => {
    isLoading.value = true
    errorMessage.value = ''

    try {
        const { data, error } = await supabase
            .rpc('get_collaborators')

        if (error) {
            throw error
        }

        collaborators.value = data.map((item, index) => {
            const name = getCollaboratorName(item)

            return {
                id: item.id,
                name: name,
                initials: getInitials(name),
                email: item.email || '',
                realizations: Number(item.realizations),
                competences: Number(item.competences),
                color: colors[index % colors.length]
            }
        })

        currentPage.value = 1

    } catch (error) {
        console.error(error.message)

        errorMessage.value =
            'Impossible de récupérer les collaborateurs.'

    } finally {
        isLoading.value = false
    }
}

// 4. Recherche et filtres

const filteredCollaborators = computed(() => {
    const query = search.value.trim().toLowerCase()

    return collaborators.value.filter(collaborator => {

        const matchesSearch =
            collaborator.name.toLowerCase().includes(query) ||
            collaborator.email.toLowerCase().includes(query)

        const matchesFilter =
            selectedFilter.value === 'all' ||
            (
                selectedFilter.value === 'active' &&
                collaborator.realizations > 0
            ) ||
            (
                selectedFilter.value === 'inactive' &&
                collaborator.realizations === 0
            )

        return matchesSearch && matchesFilter
    })
})

// 5. Pagination

const totalPages = computed(() => {
    return Math.max(
        1,
        Math.ceil(
            filteredCollaborators.value.length / pageSize.value
        )
    )
})

const paginatedCollaborators = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value
    const end = start + pageSize.value

    return filteredCollaborators.value.slice(start, end)
})

const nextPage = () => {
    if (currentPage.value < totalPages.value) {
        currentPage.value++
    }
}

const previousPage = () => {
    if (currentPage.value > 1) {
        currentPage.value--
    }
}

// 6. Réinitialisation des filtres

const resetFilters = () => {
    search.value = ''
    selectedFilter.value = 'all'
    currentPage.value = 1
}

// Retour à la première page après une recherche
watch([search, selectedFilter, pageSize], () => {
    currentPage.value = 1
})

// 7. Chargement de la page

onMounted(() => {
    getCollaborators()
})
</script>

<template>
    <div class="rh-layout">

        <RhSideBar />

        <main class="main-content">

            <RhNavBar title="Liste des collaborateurs" />

            <section class="page-content">

                <!-- En-tête -->
                <div class="page-head">
                    <h1>Liste des collaborateurs</h1>
                    <p>
                        Retrouvez les profils des collaborateurs enregistrés.
                    </p>
                </div>

                <div class="table-card">

                    <!-- Recherche et filtres -->
                    <div class="toolbar">

                        <input
                            v-model="search"
                            type="search"
                            placeholder="Rechercher un collaborateur..."
                        />

                        <div class="filters">

                            <select v-model="selectedFilter">
                                <option value="all">
                                    Tous les profils
                                </option>

                                <option value="active">
                                    Avec réalisations
                                </option>

                                <option value="inactive">
                                    Sans réalisations
                                </option>
                            </select>

                            <button
                                type="button"
                                @click="resetFilters"
                            >
                                <i class="bi bi-arrow-counterclockwise"></i>
                                Réinitialiser
                            </button>

                        </div>

                    </div>

                    <!-- Chargement -->
                    <p v-if="isLoading" class="loading">
                        Chargement des collaborateurs...
                    </p>

                    <!-- Gestion des erreurs -->
                    <p
                        v-else-if="errorMessage"
                        class="error"
                        role="alert"
                    >
                        {{ errorMessage }}
                    </p>

                    <!-- Tableau des collaborateurs -->
                    <div v-else class="table-wrapper">

                        <table>

                            <thead>
                                <tr>
                                    <th>Collaborateur</th>
                                    <th>E-mail</th>
                                    <th>Réalisations</th>
                                    <th>Compétences</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>

                                <tr
                                    v-for="collaborator in paginatedCollaborators"
                                    :key="collaborator.id"
                                >

                                    <!-- Nom et avatar -->
                                    <td>
                                        <div class="collaborator-info">

                                            <span
                                                class="avatar"
                                                :style="{
                                                    backgroundColor: collaborator.color
                                                }"
                                            >
                                                {{ collaborator.initials }}
                                            </span>

                                            <strong>
                                                {{ collaborator.name }}
                                            </strong>

                                        </div>
                                    </td>

                                    <!-- Email -->
                                    <td>
                                        {{ collaborator.email }}
                                    </td>

                                    <!-- Réalisations -->
                                    <td>
                                        {{ collaborator.realizations }}
                                    </td>

                                    <!-- Compétences -->
                                    <td>
                                        <span class="competence-badge">
                                            {{ collaborator.competences }}
                                            compétences
                                        </span>
                                    </td>

                                    <!-- Portfolio -->
                                    <td>
                                        <RouterLink
                                            :to="`/rh/collaborateur/${collaborator.id}`"
                                            class="portfolio-btn"
                                        >
                                            <i class="bi bi-eye"></i>
                                            Voir le portfolio
                                        </RouterLink>
                                    </td>

                                </tr>

                                <!-- Aucun résultat -->
                                <tr v-if="filteredCollaborators.length === 0">
                                    <td colspan="5" class="empty">
                                        Aucun collaborateur trouvé.
                                    </td>
                                </tr>

                            </tbody>

                        </table>

                    </div>

                    <!-- Pagination -->
                    <div
                        v-if="!isLoading && !errorMessage"
                        class="table-footer"
                    >

                        <span>
                            {{ paginatedCollaborators.length }}
                            profils affichés sur
                            {{ filteredCollaborators.length }}
                        </span>

                        <div class="pagination">

                            <button
                                type="button"
                                :disabled="currentPage === 1"
                                @click="previousPage"
                            >
                                Précédent
                            </button>

                            <span>
                                Page {{ currentPage }} sur {{ totalPages }}
                            </span>

                            <button
                                type="button"
                                :disabled="currentPage >= totalPages"
                                @click="nextPage"
                            >
                                Suivant
                            </button>

                        </div>

                    </div>

                </div>

            </section>

        </main>

    </div>
</template>

<style scoped>
.rh-layout {
    display: flex;
    min-height: 100vh;
    background: #f3f6fb;
    color: #233550;
}

.main-content {
    flex: 1;
    min-width: 0;
}

.page-content {
    padding: 30px;
}

/* En-tête */

.page-head h1 {
    font-size: 26px;
    margin: 0;
}

.page-head p {
    color: #94a3b8;
    font-size: 14px;
}

/* Conteneur principal */

.table-card {
    background: white;
    padding: 22px;
    margin-top: 25px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
}

/* Recherche et filtres */

.toolbar,
.filters,
.table-footer,
.pagination {
    display: flex;
    align-items: center;
    gap: 12px;
}

.toolbar,
.table-footer {
    justify-content: space-between;
    flex-wrap: wrap;
}

.toolbar input,
select,
button,
.portfolio-btn {
    padding: 10px 12px;
    border: 1px solid #dfe7f1;
    border-radius: 8px;
    background: white;
    color: #475569;
}

.toolbar input {
    width: 320px;
    max-width: 100%;
    background: #f8fafc;
}

.toolbar input:focus,
select:focus {
    outline: 1px solid #6366f1;
}

/* Tableau */

.table-wrapper {
    overflow-x: auto;
    margin-top: 20px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
}

table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 13px;
}

th {
    background: #f4f7fb;
    color: #94a3b8;
    font-size: 11px;
    text-transform: uppercase;
}

th,
td {
    padding: 18px 14px;
    border-bottom: 1px solid #edf2f7;
}

tbody tr:last-child td {
    border-bottom: none;
}

tbody tr:hover {
    background: #f8fafc;
}

/* Collaborateurs */

.collaborator-info {
    display: flex;
    align-items: center;
    gap: 12px;
}

.avatar {
    width: 38px;
    height: 38px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    font-weight: bold;
    flex-shrink: 0;
}

.competence-badge {
    background: #dff6ef;
    color: #0d9488;
    padding: 6px 10px;
    border-radius: 20px;
    white-space: nowrap;
}

/* Bouton portfolio */

.portfolio-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    text-decoration: none;
    white-space: nowrap;
    font-size: 12px;
}

.portfolio-btn:hover {
    background: #eef2ff;
    color: #4f46e5;
}

/* Pagination */

.table-footer {
    margin-top: 18px;
    font-size: 12px;
    color: #94a3b8;
}

button {
    cursor: pointer;
}

button:hover:not(:disabled) {
    background: #f1f5f9;
}

button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

/* États de la page */

.empty,
.loading {
    text-align: center;
    color: #94a3b8;
    padding: 25px;
}

.error {
    color: #dc2626;
    padding: 15px;
}
</style>