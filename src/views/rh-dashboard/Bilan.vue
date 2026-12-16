<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { supabase } from '@/lib/supabase'
import Chart from 'chart.js/auto'


import Icone from '@/components/Icone.vue'

// États globaux
const isLoading = ref(true)
const errorMessage = ref('')

const collaborators = ref([])
const totalReferencedSkills = ref(0)

// États du périmètre sélectionné et du détail par catégorie
const selectedCollaboratorId = ref('all')
const selectedCollaboratorCategories = ref([])
const isLoadingDetails = ref(false)
const collaboratorSortField = ref('realizations')
const collaboratorSortDirection = ref('desc')
const detailsErrorMessage = ref('')
let detailsRequestId = 0

// Références Canvas Chart.js
const doughnutCanvas = ref(null)
const barCanvas = ref(null)
let doughnutChart = null
let barChart = null

const traduireErreur = (err) => {
    const msg = String(err?.message || err || '').toLowerCase()

    if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed')) {
        return 'échec de connexion au serveur.'
    }
    if (msg.includes('jwt') || msg.includes('session') || msg.includes('not authenticated')) {
        return 'session expirée ou non authentifiée.'
    }
    if (msg.includes('permission denied') || msg.includes('row-level security') || msg.includes('401') || msg.includes('403')) {
        return 'accès refusé aux données.'
    }
    if (msg.includes('timeout')) {
        return 'délai de réponse dépassé.'
    }
    return 'service temporairement indisponible.'
}

// Formatage des noms
const formatName = (name) => {
    return String(name || 'Collaborateur')
        .replace(/[._-]/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map(word =>
            word.charAt(0).toUpperCase() +
            word.slice(1).toLowerCase()
        )
        .join(' ')
}

const getInitials = (name) => {
    return formatName(name)
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join('')
}

const sortedCollaborators = computed(() => {
    const direction = collaboratorSortDirection.value === 'asc' ? 1 : -1

    return [...collaborators.value].sort((a, b) => {
        const difference = Number(a[collaboratorSortField.value] || 0) -
            Number(b[collaboratorSortField.value] || 0)

        if (difference !== 0) {
            return difference * direction
        }

        return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })
    })
})

const sortCollaboratorsBy = (field) => {
    if (collaboratorSortField.value === field) {
        collaboratorSortDirection.value =
            collaboratorSortDirection.value === 'asc' ? 'desc' : 'asc'
        return
    }

    collaboratorSortField.value = field
    collaboratorSortDirection.value = 'desc'
}

// Chargement des données globales
const loadBilanData = async () => {
    isLoading.value = true
    errorMessage.value = ''

    try {
        const [collabRes, summaryRes] = await Promise.all([
            supabase.rpc('get_collaborators'),
            supabase.rpc('get_skills_summary')
        ])

        if (collabRes.error) throw collabRes.error
        if (summaryRes.error) throw summaryRes.error

        const referencedCount = (summaryRes.data?.skills || []).length
        totalReferencedSkills.value = referencedCount

        collaborators.value = (collabRes.data || []).map((item) => {
            const name = formatName(item.name)
            const validated = Number(item.competences || 0)
            const nonValidated = Math.max(0, referencedCount - validated)
            const rate = referencedCount > 0
                ? Math.round((validated / referencedCount) * 100)
                : 0

            return {
                id: item.id,
                name,
                initials: getInitials(name),
                email: item.email || '',
                realizations: Number(item.realizations || 0),
                validated,
                nonValidated,
                rate
            }
        })
    } catch (error) {
        console.error(error.message)
        errorMessage.value = 'Impossible de charger les données du bilan : ' + traduireErreur(error)
    } finally {
        isLoading.value = false
        await nextTick()
        renderCharts()
    }
}

// Chargement synchronisé du détail par catégorie lorsqu'un collaborateur est sélectionné
const loadCollaboratorCategories = async (userId) => {
    const currentRequest = ++detailsRequestId

    // Réinitialisation immédiate du détail et des erreurs lors du changement de sélection
    selectedCollaboratorCategories.value = []
    detailsErrorMessage.value = ''

    if (userId === 'all') {
        isLoadingDetails.value = false
        await nextTick()
        if (currentRequest === detailsRequestId) {
            renderCharts()
        }
        return
    }

    isLoadingDetails.value = true
    await nextTick()
    if (currentRequest === detailsRequestId) {
        renderCharts()
    }

    try {
        const { data, error } = await supabase.rpc('get_collaborator_competences', {
            p_user_id: userId
        })

        // Ignorer toute réponse obsolète si l'utilisateur a changé de sélection entre-temps
        if (currentRequest !== detailsRequestId) return

        if (error) throw error

        selectedCollaboratorCategories.value = (data || []).map(item => {
            const mobilisees = Number(item.mobilisees || 0)
            const attendues = Number(item.attendues || 0)
            return {
                id: item.id_categorie,
                title: item.title || 'Catégorie',
                validated: mobilisees,
                nonValidated: Math.max(0, attendues - mobilisees),
                percentage: Number(item.percentage || 0)
            }
        })
    } catch (error) {
        if (currentRequest !== detailsRequestId) return

        console.error(error.message)
        selectedCollaboratorCategories.value = []
        detailsErrorMessage.value =
            'Impossible de charger le détail par catégorie : ' + traduireErreur(error)
    } finally {
        if (currentRequest === detailsRequestId) {
            isLoadingDetails.value = false
            await nextTick()
            if (currentRequest === detailsRequestId) {
                renderCharts()
            }
        }
    }
}

watch(selectedCollaboratorId, (newId) => {
    loadCollaboratorCategories(newId)
})

// Statistiques calculées selon le filtre
const currentCollaborator = computed(() => {
    if (selectedCollaboratorId.value === 'all') return null
    return collaborators.value.find(c => c.id === selectedCollaboratorId.value) || null
})

const totals = computed(() => {
    if (currentCollaborator.value) {
        return {
            validated: currentCollaborator.value.validated,
            nonValidated: currentCollaborator.value.nonValidated,
            rate: currentCollaborator.value.rate
        }
    }

    const totalValidated = collaborators.value.reduce((acc, c) => acc + c.validated, 0)
    const totalNonValidated = collaborators.value.reduce((acc, c) => acc + c.nonValidated, 0)
    const totalPossible = totalValidated + totalNonValidated
    const rate = totalPossible > 0 ? Math.round((totalValidated / totalPossible) * 100) : 0

    return {
        validated: totalValidated,
        nonValidated: totalNonValidated,
        rate
    }
})

// Rendu des graphiques Chart.js
const destroyCharts = () => {
    if (doughnutChart) {
        doughnutChart.destroy()
        doughnutChart = null
    }
    if (barChart) {
        barChart.destroy()
        barChart = null
    }
}

const renderCharts = () => {
    destroyCharts()

    if (doughnutCanvas.value) {
        // 1. Graphique en anneau : Validées vs Non validées
        doughnutChart = new Chart(doughnutCanvas.value, {
            type: 'doughnut',
            data: {
                labels: ['Compétences validées', 'Compétences non validées'],
                datasets: [
                    {
                        data: [totals.value.validated, totals.value.nonValidated],
                        backgroundColor: ['#14b8a6', '#e2e8f0'],
                        borderColor: ['#0d9488', '#cbd5e1'],
                        borderWidth: 1,
                        hoverOffset: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 16,
                            usePointStyle: true
                        }
                    }
                }
            }
        })
    }

    // Ne pas dessiner le graphique en barres s'il est masqué par un chargement ou une erreur de détail
    const isSingle = Boolean(currentCollaborator.value)
    if (!barCanvas.value || (isSingle && (isLoadingDetails.value || detailsErrorMessage.value))) {
        return
    }

    // 2. Graphique en barres : Par collaborateur (vue globale) ou par bloc (collaborateur ciblé)
    const labels = isSingle
        ? selectedCollaboratorCategories.value.map(c => c.title)
        : collaborators.value.map(c => c.name)

    const validatedData = isSingle
        ? selectedCollaboratorCategories.value.map(c => c.validated)
        : collaborators.value.map(c => c.validated)

    const nonValidatedData = isSingle
        ? selectedCollaboratorCategories.value.map(c => c.nonValidated)
        : collaborators.value.map(c => c.nonValidated)

    barChart = new Chart(barCanvas.value, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Validées',
                    data: validatedData,
                    backgroundColor: '#405cf5',
                    borderRadius: 6
                },
                {
                    label: 'Non validées',
                    data: nonValidatedData,
                    backgroundColor: '#dce5fa',
                    borderRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    grid: { display: false }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 16,
                        usePointStyle: true
                    }
                }
            }
        }
    })
}

onMounted(() => {
    loadBilanData()
})

onBeforeUnmount(() => {
    detailsRequestId++
    destroyCharts()
})
</script>

<template>
    <div>

        <div class="sc-entete-page">
            <div>
                <h1 class="sc-h1">Bilan des compétences</h1>
                <p class="sc-texte-2">
                    Visualisez la répartition des compétences validées et non validées des collaborateurs.
                </p>
            </div>

            <div class="filtre-collaborateur">
                <label for="select-collab" class="sc-texte-2">Périmètre :</label>
                <select id="select-collab" v-model="selectedCollaboratorId" class="sc-input">
                    <option value="all">Tous les collaborateurs ({{ collaborators.length }})</option>
                    <option v-for="collab in collaborators" :key="collab.id" :value="collab.id">
                        {{ collab.name }}
                    </option>
                </select>
            </div>
        </div>

        <p v-if="isLoading" class="sc-texte-2">Chargement du bilan...</p>

        <div v-else-if="errorMessage" class="sc-carte" role="alert">
            <p>{{ errorMessage }}</p>
            <button type="button" class="sc-btn" @click="loadBilanData">Réessayer</button>
        </div>

        <div v-else class="sc-pile sc-pile--large">

            <!-- Cartes de synthèse -->
            <div class="sc-grille">
                <article class="sc-stat">
                    <div class="sc-stat__haut">
                        Compétences validées
                        <span class="sc-stat__icone">
                            <Icone nom="medaille" />
                        </span>
                    </div>
                    <div class="sc-stat__chiffre">{{ totals.validated }}</div>
                    <div class="sc-stat__pied">
                        {{ currentCollaborator ?
                            `Sur ${totalReferencedSkills} du référentiel` : 'Cumul sur toute l’équipe' }}
                    </div>
                </article>

                <article class="sc-stat">
                    <div class="sc-stat__haut">
                        Compétences non validées
                        <span class="sc-stat__icone">
                            <Icone nom="cible" />
                        </span>
                    </div>
                    <div class="sc-stat__chiffre">{{ totals.nonValidated }}</div>
                    <div class="sc-stat__pied">Restant à mobiliser</div>
                </article>

                <article class="sc-stat">
                    <div class="sc-stat__haut">
                        Taux de validation
                        <span class="sc-stat__icone">
                            <Icone nom="calques" />
                        </span>
                    </div>
                    <div class="sc-stat__chiffre">{{ totals.rate }} %</div>
                    <div class="sc-stat__pied">Couverture globale</div>
                </article>

                <article class="sc-stat">
                    <div class="sc-stat__haut">
                        Référentiel actif
                        <span class="sc-stat__icone">
                            <Icone nom="dossier" />
                        </span>
                    </div>
                    <div class="sc-stat__chiffre">{{ totalReferencedSkills }}</div>
                    <div class="sc-stat__pied">Compétences attendues</div>
                </article>
            </div>

            <!-- Graphiques Chart.js -->
            <div class="sc-grille sc-grille--large">
                <section class="sc-carte">
                    <div class="sc-carte__entete">
                        <div>
                            <h2 class="sc-h3">Répartition globale</h2>
                            <p class="sc-texte-2">
                                {{ currentCollaborator ? currentCollaborator.name : 'Ensemble des collaborateurs' }}
                            </p>
                        </div>
                        <span class="sc-tag">Chart.js</span>
                    </div>

                    <div class="chart-box">
                        <canvas ref="doughnutCanvas"></canvas>
                    </div>
                </section>

                <section class="sc-carte">
                    <div class="sc-carte__entete">
                        <div>
                            <h2 class="sc-h3">
                                {{ currentCollaborator ? 'Détail par catégorie' : 'Comparaison par collaborateur' }}
                            </h2>
                            <p class="sc-texte-2">Compétences validées vs non validées</p>
                        </div>
                        <span class="sc-tag">
                            {{ currentCollaborator
                                ? (isLoadingDetails
                                    ? 'Chargement...'
                                    : detailsErrorMessage
                                        ? 'Indisponible'
                                        : `${selectedCollaboratorCategories.length} catégorie(s)`)
                                : `${collaborators.length} profil(s)`
                            }}
                        </span>
                    </div>

                    <div v-if="currentCollaborator && isLoadingDetails" class="detail-etat">
                        <p class="sc-texte-2">Chargement du détail par catégorie…</p>
                    </div>

                    <div v-else-if="currentCollaborator && detailsErrorMessage" class="sc-alerte sc-alerte--erreur" role="alert">
                        <Icone nom="erreur" />
                        <div class="sc-pile">
                            <span>{{ detailsErrorMessage }}</span>
                            <div>
                                <button
                                    type="button"
                                    class="sc-btn sc-btn--contour sc-btn--petit"
                                    @click="loadCollaboratorCategories(selectedCollaboratorId)"
                                >
                                    Réessayer
                                </button>
                            </div>
                        </div>
                    </div>

                    <div v-else class="chart-box">
                        <canvas ref="barCanvas"></canvas>
                    </div>
                </section>
            </div>

            <!-- Tableau récapitulatif par collaborateur -->
            <section class="sc-carte">
                <div class="sc-carte__entete">
                    <div>
                        <h2 class="sc-h3">Détail par collaborateur</h2>
                        <p class="sc-texte-2">
                            Cliquez sur un indicateur pour trier le tableau, puis recliquez pour inverser l’ordre.
                        </p>
                    </div>
                </div>

                <div class="table-wrapper">
                    <table class="bilan-table">
                        <thead>
                            <tr>
                                <th>Collaborateur</th>
                                <th :aria-sort="collaboratorSortField === 'realizations' ? (collaboratorSortDirection === 'asc' ? 'ascending' : 'descending') : 'none'">
                                    <button
                                        type="button"
                                        class="sort-button"
                                        @click="sortCollaboratorsBy('realizations')"
                                    >
                                        Réalisations
                                        <span v-if="collaboratorSortField === 'realizations'" aria-hidden="true">
                                            {{ collaboratorSortDirection === 'asc' ? '↑' : '↓' }}
                                        </span>
                                    </button>
                                </th>
                                <th :aria-sort="collaboratorSortField === 'validated' ? (collaboratorSortDirection === 'asc' ? 'ascending' : 'descending') : 'none'">
                                    <button
                                        type="button"
                                        class="sort-button"
                                        @click="sortCollaboratorsBy('validated')"
                                    >
                                        Validées
                                        <span v-if="collaboratorSortField === 'validated'" aria-hidden="true">
                                            {{ collaboratorSortDirection === 'asc' ? '↑' : '↓' }}
                                        </span>
                                    </button>
                                </th>
                                <th :aria-sort="collaboratorSortField === 'nonValidated' ? (collaboratorSortDirection === 'asc' ? 'ascending' : 'descending') : 'none'">
                                    <button
                                        type="button"
                                        class="sort-button"
                                        @click="sortCollaboratorsBy('nonValidated')"
                                    >
                                        Non validées
                                        <span v-if="collaboratorSortField === 'nonValidated'" aria-hidden="true">
                                            {{ collaboratorSortDirection === 'asc' ? '↑' : '↓' }}
                                        </span>
                                    </button>
                                </th>
                                <th :aria-sort="collaboratorSortField === 'rate' ? (collaboratorSortDirection === 'asc' ? 'ascending' : 'descending') : 'none'">
                                    <button
                                        type="button"
                                        class="sort-button"
                                        @click="sortCollaboratorsBy('rate')"
                                    >
                                        Progression
                                        <span v-if="collaboratorSortField === 'rate'" aria-hidden="true">
                                            {{ collaboratorSortDirection === 'asc' ? '↑' : '↓' }}
                                        </span>
                                    </button>
                                </th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="collab in sortedCollaborators" :key="collab.id">
                                <td>
                                    <div class="collab-cell">
                                        <span class="sc-avatar">{{ collab.initials }}</span>
                                        <div>
                                            <strong>{{ collab.name }}</strong>
                                            <small class="sc-texte-2">{{ collab.email }}</small>
                                        </div>
                                    </div>
                                </td>
                                <td>{{ collab.realizations }}</td>
                                <td><span class="badge-valide">{{ collab.validated }}</span></td>
                                <td><span class="badge-non-valide">{{ collab.nonValidated }}</span></td>
                                <td>
                                    <div class="progress-cell">
                                        <div class="progress-bar-bg">
                                            <div class="progress-bar-fill" :style="{ width: `${collab.rate}%` }"></div>
                                        </div>
                                        <span>{{ collab.rate }} %</span>
                                    </div>
                                </td>
                                <td>
                                    <RouterLink :to="`/rh/collaborateur/${collab.id}`"
                                        class="sc-btn sc-btn--contour sc-btn--petit">
                                        Portfolio
                                    </RouterLink>
                                </td>
                            </tr>
                            <tr v-if="collaborators.length === 0">
                                <td colspan="6" class="empty-cell">Aucun collaborateur enregistré.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </section>

        </div>
    </div>
</template>

<style scoped>
.filtre-collaborateur {
    display: flex;
    align-items: center;
    gap: var(--sc-3);
}

.filtre-collaborateur select {
    min-width: 240px;
}

.chart-box {
    position: relative;
    height: 300px;
    width: 100%;
    margin-top: var(--sc-3);
}

.detail-etat {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 300px;
    margin-top: var(--sc-3);
}

.table-wrapper {
    overflow-x: auto;
    margin-top: var(--sc-3);
}

.bilan-table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 14px;
}

.bilan-table th {
    padding: 12px;
    font-size: 12px;
    text-transform: uppercase;
    color: var(--sc-gris);
    border-bottom: 1px solid var(--sc-ligne);
}

.sort-button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-transform: inherit;
    cursor: pointer;
}

.sort-button:hover {
    color: var(--sc-bleu);
}

.sort-button:focus-visible {
    outline: 2px solid var(--sc-bleu);
    outline-offset: 3px;
    border-radius: 2px;
}

.bilan-table td {
    padding: 14px 12px;
    border-bottom: 1px solid var(--sc-ligne);
}

.collab-cell {
    display: flex;
    align-items: center;
    gap: var(--sc-3);
}

.collab-cell small {
    display: block;
}

.badge-valide {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--sc-vert-pale);
    color: var(--sc-vert);
    font-weight: 600;
    font-size: 12px;
}

.badge-non-valide {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--sc-champ);
    color: var(--sc-gris);
    font-weight: 600;
    font-size: 12px;
}

.progress-cell {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 130px;
}

.progress-bar-bg {
    flex: 1;
    height: 8px;
    background: var(--sc-ligne);
    border-radius: 999px;
    overflow: hidden;
}

.progress-bar-fill {
    height: 100%;
    background: var(--sc-bleu);
    border-radius: 999px;
}

.empty-cell {
    text-align: center;
    padding: 24px;
    color: var(--sc-gris);
}
</style>
