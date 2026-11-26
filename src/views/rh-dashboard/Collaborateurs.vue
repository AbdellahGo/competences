<script setup>
import { ref } from 'vue'
import RhSideBar from '@/components/RhSideBar.vue'
import RhNavBar from '@/components/RhNavBar.vue'

const search = ref('')
const selectedFilter = ref('all')
const currentPage = ref(1)
const pageSize = ref(5)

const isLoading = ref(false)
const errorMessage = ref('')

const collaborators = ref([
    {
        id: 1,
        name: 'Sophie Martin',
        initials: 'SM',
        email: 'sophie.martin@example.fr',
        realizations: 12,
        competences: 18,
        color: '#eadcff'
    },
    {
        id: 2,
        name: 'Thomas Bernard',
        initials: 'TB',
        email: 'thomas.bernard@example.fr',
        realizations: 9,
        competences: 14,
        color: '#ccf5ee'
    },
    {
        id: 3,
        name: 'Julie Petit',
        initials: 'JP',
        email: 'julie.petit@example.fr',
        realizations: 8,
        competences: 15,
        color: '#ffe4c4'
    },
    {
        id: 4,
        name: 'Malo Dubois',
        initials: 'MD',
        email: 'malo.dubois@example.fr',
        realizations: 6,
        competences: 11,
        color: '#fce0eb'
    },
    {
        id: 5,
        name: 'Chloé Laurent',
        initials: 'CL',
        email: 'chloe.laurent@example.fr',
        realizations: 10,
        competences: 16,
        color: '#eadcff'
    }
])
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

                            <button type="button">
                                <i class="bi bi-funnel"></i>
                                Filtres
                            </button>

                        </div>

                    </div>

                    <!-- Chargement et erreurs -->
                    <p v-if="isLoading">
                        Chargement des collaborateurs...
                    </p>

                    <p v-else-if="errorMessage" class="error" role="alert">
                        {{ errorMessage }}
                    </p>

                    <!-- Tableau -->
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
                                    v-for="collaborator in collaborators"
                                    :key="collaborator.id"
                                >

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

                                    <td>
                                        {{ collaborator.email }}
                                    </td>

                                    <td>
                                        {{ collaborator.realizations }}
                                    </td>

                                    <td>
                                        <span class="competence-badge">
                                            {{ collaborator.competences }}
                                            compétences
                                        </span>
                                    </td>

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

                                <tr v-if="collaborators.length === 0">
                                    <td colspan="5" class="empty">
                                        Aucun collaborateur trouvé.
                                    </td>
                                </tr>

                            </tbody>

                        </table>

                    </div>

                    <!-- Pagination -->
                    <div class="table-footer">

                        <span>
                            {{ collaborators.length }} profils affichés
                        </span>

                        <div class="pagination">

                            <button :disabled="currentPage === 1">
                                Précédent
                            </button>

                            <span>Page {{ currentPage }}</span>

                            <button>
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

.page-head h1 {
    font-size: 26px;
    margin: 0;
}

.page-head p {
    color: #94a3b8;
    font-size: 14px;
}

.table-card {
    background: white;
    padding: 22px;
    margin-top: 25px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
}

.toolbar, .filters, .table-footer, .pagination {
    display: flex;
    align-items: center;
    gap: 12px;
}

.toolbar, .table-footer {
    justify-content: space-between;
}

.toolbar input, select, button, .portfolio-btn {
    padding: 10px 12px;
    border: 1px solid #dfe7f1;
    border-radius: 8px;
    background: white;
    color: #475569;
}

.toolbar input {
    width: 320px;
    background: #f8fafc;
}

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

th, td {
    padding: 18px 14px;
    border-bottom: 1px solid #edf2f7;
}

.collaborator-info {
    display: flex;
    align-items: center;
    gap: 12px;
}

.avatar {
    padding: 10px;
    border-radius: 10px;
    font-weight: bold;
}

.competence-badge {
    background: #dff6ef;
    color: #0d9488;
    padding: 6px 10px;
    border-radius: 20px;
    white-space: nowrap;
}

.portfolio-btn {
    text-decoration: none;
    white-space: nowrap;
    font-size: 12px;
}

.table-footer {
    margin-top: 18px;
    font-size: 12px;
    color: #94a3b8;
}

button {
    cursor: pointer;
}

button:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.empty {
    text-align: center;
    color: #94a3b8;
}

.error {
    color: #dc2626;
}
</style>