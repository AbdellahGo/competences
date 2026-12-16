<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { supabase } from '@/lib/supabase'

import RhNavBar from '@/components/RhNavBar.vue'

import { usersIcon, folderIcon, award, target } from '@/assets/svg'

// États

const skills = ref([])
const collaboratorsCount = ref(0)
const realizationsCount = ref(0)

const isLoading = ref(true)
const errorMessage = ref('')

const search = ref('')
// Cette variable pourra contenir cinq valeurs : default, clollaborators-desc, clollaborators-asc, realizations-desc, realizations-asc
const selectedSort = ref('default')
const selectedCategory = ref('all')
const selectedStatus = ref('all')

const currentPage = ref(1)
const pageSize = 10

const selectedSkill = ref(null)
const skillDialog = ref(null)

const colors = [
    '#405cf5',
    '#9061df',
    '#14b8a6',
    '#f5a623',
    '#ec4899'
]

// Récupération des données

const getSkillsSummary = async () => {
    isLoading.value = true
    errorMessage.value = ''

    try {
        const { data, error } = await supabase
            .rpc('get_skills_summary')

        if (error) throw error

        collaboratorsCount.value =
            Number(data.collaborators_count)

        realizationsCount.value =
            Number(data.realizations_count)

        skills.value = (data.skills || []).map(skill => ({
            ...skill,
            collaborators_count: Number(skill.collaborators_count),
            realizations_count: Number(skill.realizations_count)
        }))

        currentPage.value = 1

    } catch (error) {
        console.error(error.message)

        errorMessage.value =
            'Impossible de charger la synthèse des compétences.'

    } finally {
        isLoading.value = false
    }
}

// Statistiques principales

const referencedSkillsCount = computed(() => {
    return skills.value.length
})

const mobilizedSkills = computed(() => {
    return skills.value.filter(
        skill => skill.collaborators_count > 0
    )
})

const mobilizedSkillsCount = computed(() => {
    return mobilizedSkills.value.length
})

const coverageRate = computed(() => {
    if (referencedSkillsCount.value === 0) return 0

    return Math.round(
        mobilizedSkillsCount.value /
        referencedSkillsCount.value * 100
    )
})

const statsCardsData = computed(() => [
    {
        title: 'Collaborateurs',
        icon: usersIcon,
        stat: collaboratorsCount.value,
        subtitle: 'Profils enregistrés',
        color: '#405cf5'
    },
    {
        title: 'Compétences référencées',
        icon: target,
        stat: referencedSkillsCount.value,
        subtitle: 'Référentiel complet',
        color: '#f5a623'
    },
    {
        title: 'Compétences mobilisées',
        icon: award,
        stat: mobilizedSkillsCount.value,
        subtitle: 'Mobilisées au moins une fois',
        color: '#9061df'
    },
    {
        title: 'Réalisations totales',
        icon: folderIcon,
        stat: realizationsCount.value,
        subtitle: 'Dans tous les portfolios',
        color: '#14b8a6'
    }
])

// Répartition par catégorie

const categoryStats = computed(() => {
    const categories = new Map()

    skills.value.forEach(skill => {
        const id = skill.id_categorie

        if (!categories.has(id)) {
            categories.set(id, {
                id,
                code: skill.categorie_code,
                title: skill.categorie,
                referenced: 0,
                mobilized: 0
            })
        }

        const category = categories.get(id)

        category.referenced++

        if (skill.collaborators_count > 0) {
            category.mobilized++
        }
    })

    return Array.from(categories.values())
        .sort((a, b) =>
            String(a.code || '').localeCompare(
                String(b.code || ''),
                'fr',
                { numeric: true }
            )
        )
        .map((category, index) => ({
            ...category,
            color: colors[index % colors.length],
            percentage: Math.round(
                category.mobilized /
                category.referenced * 100
            )
        }))
})

const maxCategoryAmount = computed(() => {
    return Math.max(
        1,
        ...categoryStats.value.map(
            category => category.referenced
        )
    )
})

// Compétences les plus présentes

const topSkills = computed(() => {
    return [...mobilizedSkills.value]
        .sort((a, b) =>
            b.collaborators_count - a.collaborators_count ||
            b.realizations_count - a.realizations_count
        )
        .slice(0, 5)
})

// Recherche et filtres

const normalizeText = (value) => {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
}

const filteredSkills = computed(() => {
    const query = normalizeText(search.value)

    return skills.value.filter(skill => {

        const matchesSearch =
            normalizeText(skill.nom).includes(query) ||
            normalizeText(skill.code).includes(query) ||
            normalizeText(skill.sous_categorie).includes(query) ||
            normalizeText(skill.categorie).includes(query)

        const matchesCategory =
            selectedCategory.value === 'all' ||
            selectedCategory.value ===
            String(skill.id_categorie)

        const matchesStatus =
            selectedStatus.value === 'all' ||
            (
                selectedStatus.value === 'mobilized' &&
                skill.collaborators_count > 0
            ) ||
            (
                selectedStatus.value === 'not-mobilized' &&
                skill.collaborators_count === 0
            )

        return matchesSearch &&
            matchesCategory &&
            matchesStatus
    })
})

const sortedSkills = computed(() => {
    const result = [...filteredSkills.value]

    switch (selectedSort.value) {

        case 'collaborators-desc':
            return result.sort((a, b) =>
                b.collaborators_count - a.collaborators_count
            )

        case 'collaborators-asc':
            return result.sort((a, b) =>
                a.collaborators_count - b.collaborators_count
            )

        case 'realizations-desc':
            return result.sort((a, b) =>
                b.realizations_count - a.realizations_count
            )

        case 'realizations-asc':
            return result.sort((a, b) =>
                a.realizations_count - b.realizations_count
            )

        default:
            return result
    }
})

const toggleSort = (column) => {
    if (selectedSort.value === `${column}-desc`) {
        selectedSort.value = `${column}-asc`
    } else {
        selectedSort.value = `${column}-desc`
    }
}

// Pagination

const totalPages = computed(() => {
    return Math.max(
        1,
        Math.ceil(filteredSkills.value.length / pageSize)
    )
})

const paginatedSkills = computed(() => {
    const start = (currentPage.value - 1) * pageSize

    return sortedSkills.value.slice(
        start,
        start + pageSize
    )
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

const resetFilters = () => {
    search.value = ''
    selectedCategory.value = 'all'
    selectedStatus.value = 'all'
    selectedSort.value = 'default'
    currentPage.value = 1
}

watch(
    [
        search,
        selectedCategory,
        selectedStatus,
        selectedSort
    ],
    () => {
        currentPage.value = 1
    }
)

// Formatage des collaborateurs

const formatName = (name) => {
    return String(name || 'Collaborateur')
        .replace(/[._-]/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map(word =>
            word.charAt(0).toUpperCase() +
            word.slice(1)
        )
        .join(' ')
}

const getInitials = (name) => {
    return formatName(name)
        .split(' ')
        .slice(0, 2)
        .map(word => word.charAt(0))
        .join('')
}

// Modale des collaborateurs

const openSkill = async (skill) => {
    selectedSkill.value = skill

    await nextTick()

    if (skillDialog.value && !skillDialog.value.open) {
        skillDialog.value.showModal()
    }
}

const closeSkill = () => {
    skillDialog.value?.close()
}

const handleDialogClose = () => {
    selectedSkill.value = null
}

// Export CSV

const escapeCsv = (value) => {
    let text = String(value ?? '')

    // Empêcher l'interprétation comme formule Excel
    if (/^\s*[=+\-@]|^[\t\r\n]/.test(text)) {
        text = "'" + text
    }

    return `"${text.replace(/"/g, '""')}"`
}

const exportSummary = () => {
    const headers = [
        'Code',
        'Competence',
        'Categorie',
        'Sous-categorie',
        'Collaborateurs',
        'Realisations',
        'Statut'
    ]

    const rows = sortedSkills.value.map(skill => [
        skill.code,
        skill.nom,
        skill.categorie,
        skill.sous_categorie,
        skill.collaborators_count,
        skill.realizations_count,
        skill.collaborators_count > 0
            ? 'Mobilisee'
            : 'Non mobilisee'
    ])

    const csv = [headers, ...rows]
        .map(row => row.map(escapeCsv).join(';'))
        .join('\r\n')

    const blob = new Blob(
        ['\uFEFF', csv],
        { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url
    link.download = 'synthese-competences.csv'

    document.body.appendChild(link)
    link.click()
    link.remove()

    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Chargement initial

onMounted(() => {
    getSkillsSummary()
})
</script>

<template>
    <div class="rh-layout">

        <RhSideBar />

        <main class="main-content">

            <RhNavBar title="Synthèse globale des compétences" />

            <section class="page-content">

                <!-- En-tête -->

                <div class="page-head">

                    <div>
                        <h1>Synthèse globale des compétences</h1>

                        <p>
                            Analysez les compétences représentées
                            dans l'organisation.
                        </p>
                    </div>

                    <button type="button" class="action-btn" :disabled="isLoading || !!errorMessage"
                        @click="exportSummary">
                        <i class="bi bi-download"></i>
                        Exporter la synthèse
                    </button>

                </div>

                <!-- Chargement et erreurs -->

                <p v-if="isLoading" class="empty">
                    Chargement de la synthèse...
                </p>

                <div v-else-if="errorMessage" class="error" role="alert">
                    <p>{{ errorMessage }}</p>

                    <button class="action-btn" @click="getSkillsSummary">
                        Réessayer
                    </button>
                </div>

                <div v-else>

                    <!-- Cartes statistiques -->

                    <div class="stats-cards">

                        <div v-for="card in statsCardsData" :key="card.title" class="stat-card">

                            <div class="stat-header">

                                <span>{{ card.title }}</span>

                                <span class="stat-icon" :style="{
                                    color: card.color,
                                    backgroundColor: card.color + '18'
                                }" v-html="card.icon"></span>

                            </div>

                            <strong class="stat-value">
                                {{ card.stat }}
                            </strong>

                            <p>{{ card.subtitle }}</p>

                        </div>

                    </div>

                    <!-- Couverture globale -->

                    <div class="card coverage-card">

                        <div class="section-header">

                            <h2>Couverture globale du référentiel</h2>

                            <strong class="coverage-value">
                                {{ coverageRate }} %
                            </strong>

                        </div>

                        <div class="progress-track" role="progressbar" aria-label="Couverture globale"
                            :aria-valuenow="coverageRate" aria-valuemin="0" aria-valuemax="100">
                            <div class="progress-fill" :style="{
                                width: `${coverageRate}%`
                            }"></div>
                        </div>

                        <p>
                            {{ mobilizedSkillsCount }} compétences mobilisées
                            sur {{ referencedSkillsCount }} référencées.
                        </p>

                    </div>

                    <!-- Graphiques -->

                    <div class="charts-grid">

                        <!-- Répartition par catégorie -->

                        <div class="card">

                            <div class="section-header">
                                <h2>Répartition par catégorie</h2>
                            </div>

                            <div class="chart-legend">

                                <span>
                                    <i class="legend-referenced"></i>
                                    Référencées
                                </span>

                                <span>
                                    <i class="legend-mobilized"></i>
                                    Mobilisées
                                </span>

                            </div>

                            <div class="category-chart">

                                <div v-for="category in categoryStats" :key="category.id" class="category-item">

                                    <div class="bars-container">

                                        <div class="bar-column">

                                            <span>
                                                {{ category.referenced }}
                                            </span>

                                            <div class="vertical-bar referenced-bar" :style="{
                                                height: `${category.referenced /
                                                    maxCategoryAmount * 150
                                                    }px`
                                            }"></div>

                                        </div>

                                        <div class="bar-column">

                                            <span>
                                                {{ category.mobilized }}
                                            </span>

                                            <div class="vertical-bar mobilized-bar" :style="{
                                                height: `${category.mobilized /
                                                    maxCategoryAmount * 150
                                                    }px`
                                            }"></div>

                                        </div>

                                    </div>

                                    <strong :title="category.title">
                                        {{ category.code
                                            ? `Bloc ${category.code}`
                                            : 'Sans bloc'
                                        }}
                                    </strong>

                                    <small>
                                        {{ category.percentage }} %
                                    </small>

                                </div>

                            </div>

                            <p v-if="categoryStats.length === 0" class="empty">
                                Aucune catégorie disponible.
                            </p>

                            <div class="category-description">

                                <p v-for="category in categoryStats" :key="category.id">
                                    <strong>
                                        {{ category.code || '—' }} :
                                    </strong>

                                    {{ category.title }}
                                </p>

                            </div>

                        </div>

                        <!-- Compétences les plus présentes -->

                        <div class="card">

                            <div class="section-header">
                                <h2>Compétences les plus présentes</h2>
                            </div>

                            <div class="top-skills">

                                <div v-for="(skill, index) in topSkills" :key="skill.id_competence" class="top-skill">

                                    <div class="skill-header">

                                        <button class="text-btn" @click="openSkill(skill)">
                                            {{ skill.nom }}
                                        </button>

                                        <span>
                                            {{ skill.collaborators_count }}
                                            collaborateur(s)
                                        </span>

                                    </div>

                                    <div class="progress-track">

                                        <div class="progress-fill" :style="{
                                            backgroundColor:
                                                colors[index % colors.length],

                                            width: `${skill.collaborators_count /
                                                Math.max(1, collaboratorsCount)
                                                * 100
                                                }%`
                                        }"></div>

                                    </div>

                                </div>

                                <p v-if="topSkills.length === 0" class="empty">
                                    Aucune compétence mobilisée.
                                </p>

                            </div>

                        </div>

                    </div>

                    <!-- Tableau de détail -->

                    <div class="card details-card">

                        <div class="section-header">
                            <h2>Détail des compétences</h2>
                        </div>

                        <!-- Recherche et filtres -->

                        <div class="toolbar">

                            <input v-model="search" type="search" placeholder="Rechercher une compétence..." />

                            <select v-model="selectedCategory">

                                <option value="all">
                                    Toutes les catégories
                                </option>

                                <option v-for="category in categoryStats" :key="category.id"
                                    :value="String(category.id)">
                                    {{ category.code }} —
                                    {{ category.title }}
                                </option>

                            </select>

                            <select v-model="selectedStatus">

                                <option value="all">
                                    Tous les statuts
                                </option>

                                <option value="mobilized">
                                    Mobilisées
                                </option>

                                <option value="not-mobilized">
                                    Non mobilisées
                                </option>

                            </select>

                            <select v-model="selectedSort" class="sc-input">

                                <option value="default">
                                    Tri par défaut
                                </option>

                                <optgroup label="Collaborateurs">

                                    <option value="collaborators-desc">
                                        Collaborateurs : décroissant
                                    </option>

                                    <option value="collaborators-asc">
                                        Collaborateurs : croissant
                                    </option>

                                </optgroup>

                                <optgroup label="Réalisations liées">

                                    <option value="realizations-desc">
                                        Réalisations : décroissant
                                    </option>

                                    <option value="realizations-asc">
                                        Réalisations : croissant
                                    </option>

                                </optgroup>

                            </select>

                            <button class="action-btn" @click="resetFilters">
                                Réinitialiser
                            </button>

                        </div>

                        <div class="table-wrapper">

                            <table>

                                <thead>
                                    <tr>
                                        <th>Compétence</th>

                                        <th :aria-sort="selectedSort === 'collaborators-desc'
                                            ? 'descending'
                                            : selectedSort === 'collaborators-asc'
                                                ? 'ascending'
                                                : 'none'
                                            ">
                                            <button type="button" class="sort-header"
                                                @click="toggleSort('collaborators')">
                                                Collaborateurs

                                                <span>
                                                    {{
                                                        selectedSort === 'collaborators-desc'
                                                            ? '↓'
                                                            : selectedSort === 'collaborators-asc'
                                                                ? '↑'
                                                                : '↕'
                                                    }}
                                                </span>
                                            </button>
                                        </th>

                                        <th :aria-sort="selectedSort === 'realizations-desc'
                                            ? 'descending'
                                            : selectedSort === 'realizations-asc'
                                                ? 'ascending'
                                                : 'none'
                                            ">
                                            <button type="button" class="sort-header"
                                                @click="toggleSort('realizations')">
                                                Réalisations liées

                                                <span>
                                                    {{
                                                        selectedSort === 'realizations-desc'
                                                            ? '↓'
                                                            : selectedSort === 'realizations-asc'
                                                                ? '↑'
                                                                : '↕'
                                                    }}
                                                </span>
                                            </button>
                                        </th>

                                        <th>Statut</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    <tr v-for="skill in paginatedSkills" :key="skill.id_competence">

                                        <td>

                                            <strong>
                                                {{ skill.code }} —
                                                {{ skill.nom }}
                                            </strong>

                                            <small class="subcategory">
                                                {{ skill.sous_categorie }}
                                            </small>

                                        </td>

                                        <td>
                                            {{ skill.collaborators_count }}
                                        </td>

                                        <td>
                                            {{ skill.realizations_count }}
                                        </td>

                                        <td>

                                            <span class="status" :class="{
                                                mobilized:
                                                    skill.collaborators_count > 0
                                            }">
                                                {{ skill.collaborators_count > 0
                                                    ? 'Mobilisée'
                                                    : 'Non mobilisée'
                                                }}
                                            </span>

                                        </td>

                                        <td>

                                            <button class="action-btn" :disabled="skill.collaborators_count === 0
                                                " @click="openSkill(skill)">
                                                <i class="bi bi-people"></i>
                                                Voir
                                            </button>

                                        </td>

                                    </tr>

                                    <tr v-if="filteredSkills.length === 0">

                                        <td colspan="5" class="empty">
                                            Aucune compétence trouvée.
                                        </td>

                                    </tr>

                                </tbody>

                            </table>

                        </div>

                        <!-- Pagination -->

                        <div class="table-footer">

                            <span>
                                {{ paginatedSkills.length }}
                                compétences affichées sur
                                {{ filteredSkills.length }}
                            </span>

                            <div class="pagination">

                                <button class="action-btn" :disabled="currentPage === 1" @click="previousPage">
                                    Précédent
                                </button>

                                <span>
                                    Page {{ currentPage }}
                                    sur {{ totalPages }}
                                </span>

                                <button class="action-btn" :disabled="currentPage >= totalPages" @click="nextPage">
                                    Suivant
                                </button>

                            </div>

                        </div>

                    </div>

                </div>

            </section>

        </main>

        <!-- Modale des collaborateurs associés -->

        <Teleport to="body">

            <dialog ref="skillDialog" class="skill-dialog" aria-labelledby="skill-dialog-title"
                @close="handleDialogClose" @click.self="closeSkill">

                <div v-if="selectedSkill">

                    <div class="modal-header">

                        <div>

                            <h2 id="skill-dialog-title">
                                {{ selectedSkill.code }} —
                                {{ selectedSkill.nom }}
                            </h2>

                            <p>
                                {{ selectedSkill.collaborators_count }}
                                collaborateur(s) associé(s)
                            </p>

                        </div>

                        <button class="close-btn" aria-label="Fermer" @click="closeSkill">
                            &times;
                        </button>

                    </div>

                    <div class="modal-body">

                        <div v-for="collaborator in selectedSkill.collaborators" :key="collaborator.id"
                            class="collaborator-row">

                            <div class="avatar">
                                {{ getInitials(collaborator.name) }}
                            </div>

                            <div class="collaborator-info">

                                <strong>
                                    {{ formatName(collaborator.name) }}
                                </strong>

                                <small>
                                    {{ collaborator.email }}
                                </small>

                            </div>

                            <RouterLink :to="`/rh/collaborateur/${collaborator.id}`" class="action-btn"
                                @click="closeSkill">
                                Voir le portfolio
                            </RouterLink>

                        </div>

                        <p v-if="selectedSkill.collaborators.length === 0" class="empty">
                            Aucun collaborateur associé.
                        </p>

                    </div>

                    <div class="modal-footer">

                        <button class="action-btn" @click="closeSkill">
                            Fermer
                        </button>

                    </div>

                </div>

            </dialog>

        </Teleport>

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

.page-head,
.section-header,
.stat-header,
.skill-header,
.table-footer,
.pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.page-head {
    margin-bottom: 25px;
    flex-wrap: wrap;
}

.page-head h1 {
    font-size: 26px;
    margin: 0;
}

p {
    color: #8493a8;
    font-size: 13px;
}

h2 {
    font-size: 16px;
    margin: 0;
}

/* Cartes statistiques */

.stats-cards {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 18px;
}

.card,
.stat-card {
    background: white;
    padding: 22px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
}

.stat-header {
    font-size: 13px;
    color: #64748b;
}

.stat-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    flex-shrink: 0;
}

.stat-value {
    display: block;
    font-size: 28px;
    margin-top: 8px;
}

.stat-card p {
    margin-bottom: 0;
}

/* Couverture globale */

.coverage-card {
    margin-top: 20px;
}

.coverage-value {
    color: #405cf5;
    font-size: 22px;
}

.progress-track {
    height: 8px;
    background: #e9edf4;
    border-radius: 10px;
    overflow: hidden;
    margin-top: 10px;
}

.progress-fill {
    height: 100%;
    background: #405cf5;
    border-radius: 10px;
    transition: width 0.3s;
}

/* Graphiques */

.charts-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
    margin-top: 20px;
}

.chart-legend {
    display: flex;
    gap: 18px;
    margin-top: 15px;
    font-size: 12px;
    color: #64748b;
}

.chart-legend span {
    display: flex;
    align-items: center;
    gap: 6px;
}

.chart-legend i {
    width: 10px;
    height: 10px;
    border-radius: 3px;
}

.legend-referenced,
.referenced-bar {
    background: #dce5fa;
}

.legend-mobilized,
.mobilized-bar {
    background: #405cf5;
}

.category-chart {
    display: flex;
    justify-content: space-around;
    align-items: flex-end;
    gap: 15px;
    padding: 25px 0 15px;
}

.category-item {
    text-align: center;
    font-size: 12px;
}

.category-item small {
    display: block;
    margin-top: 5px;
    color: #8493a8;
}

.bars-container {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 6px;
    height: 175px;
    margin-bottom: 12px;
    border-bottom: 1px solid #e2e8f0;
}

.bar-column {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
}

.vertical-bar {
    width: 28px;
    border-radius: 5px 5px 0 0;
}

.category-description p {
    font-size: 11px;
    margin: 8px 0;
}

/* Compétences les plus présentes */

.top-skills {
    margin-top: 25px;
}

.top-skill {
    margin-bottom: 24px;
}

.skill-header {
    align-items: flex-start;
}

.skill-header span {
    font-size: 11px;
    color: #8493a8;
    white-space: nowrap;
}

.text-btn {
    background: transparent;
    border: none;
    padding: 0;
    color: #233550;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
}

.text-btn:hover {
    color: #405cf5;
}

/* Tableau et filtres */

.details-card {
    margin-top: 20px;
}

.toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 20px 0;
}

.toolbar input,
.toolbar select,
.action-btn {
    padding: 10px 12px;
    border: 1px solid #dfe7f1;
    border-radius: 8px;
    background: white;
    color: #475569;
    font-size: 12px;
}

.toolbar input {
    flex: 1;
    min-width: 180px;
    background: #f8fafc;
}

.toolbar select {
    max-width: 260px;
}

.table-wrapper {
    overflow-x: auto;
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
    color: #8493a8;
    font-size: 11px;
    text-transform: uppercase;
}

th,
td {
    padding: 15px 12px;
    border-bottom: 1px solid #edf2f7;
}

tbody tr:hover {
    background: #f8fafc;
}

.subcategory {
    display: block;
    color: #8493a8;
    margin-top: 5px;
}

.status {
    display: inline-block;
    background: #edf2f7;
    color: #64748b;
    padding: 6px 10px;
    border-radius: 20px;
    font-size: 11px;
    white-space: nowrap;
}

.status.mobilized {
    background: #dff6ef;
    color: #0d9488;
}

.action-btn {
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
}

.action-btn:hover:not(:disabled) {
    background: #eef2ff;
    color: #405cf5;
}

.action-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.table-footer {
    margin-top: 18px;
    flex-wrap: wrap;
    font-size: 12px;
    color: #8493a8;
}

/* Modale */

.skill-dialog {
    width: min(680px, calc(100% - 32px));
    max-height: 85vh;
    padding: 0;
    margin: auto;
    border: none;
    border-radius: 14px;
    background: white;
    color: #233550;
}

.skill-dialog::backdrop {
    background: rgba(15, 23, 42, 0.55);
    backdrop-filter: blur(3px);
}

.modal-header,
.modal-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
    padding: 20px;
    border-bottom: 1px solid #e2e8f0;
}

.modal-footer {
    justify-content: flex-end;
    border-bottom: none;
    border-top: 1px solid #e2e8f0;
}

.modal-body {
    padding: 20px;
}

.close-btn {
    border: none;
    background: #f3f6fb;
    border-radius: 8px;
    font-size: 22px;
    padding: 5px 12px;
    cursor: pointer;
}

.collaborator-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 0;
    border-bottom: 1px solid #edf2f7;
}

.avatar {
    width: 38px;
    height: 38px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #eadcff;
    color: #8055c9;
    border-radius: 10px;
    font-weight: bold;
    flex-shrink: 0;
}

.collaborator-info {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
}

.collaborator-info small {
    display: block;
    margin-top: 5px;
    color: #8493a8;
}

/* États */

.empty {
    text-align: center;
    padding: 25px;
    color: #8493a8;
}

.error {
    padding: 20px;
    background: #fef2f2;
    border-radius: 10px;
    color: #dc2626;
}

.error p {
    color: inherit;
}

@media (max-width: 1200px) {
    .stats-cards {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .charts-grid {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 650px) {
    .stats-cards {
        grid-template-columns: 1fr;
    }

    .collaborator-row {
        flex-wrap: wrap;
    }

    .page-content {
        padding: 15px;
    }
}
/* Tri des colonnes du tableau */

.sort-header {
    display: inline-flex;
    align-items: center;
    gap: var(--sc-2);
    padding: 0;
    border: none;
    background: transparent;
    color: var(--sc-gris);
    font: inherit;
    text-transform: uppercase;
    cursor: pointer;
    white-space: nowrap;
    transition: color var(--sc-transition);
}

.sort-header span {
    font-size: 15px;
}

.sort-header:hover {
    color: var(--sc-bleu);
}

th[aria-sort="ascending"] .sort-header,
th[aria-sort="descending"] .sort-header {
    color: var(--sc-bleu);
    font-weight: 600;
}

.sort-header:focus-visible {
    outline: 2px solid var(--sc-bleu);
    outline-offset: 4px;
    border-radius: var(--sc-rayon);
}

.toolbar select.sc-input {
    width: auto;
    max-width: 280px;
    padding-right: 36px;
    font-family: var(--sc-police);
    background-color: var(--sc-champ);
    border-radius: var(--sc-rayon);
}
</style>