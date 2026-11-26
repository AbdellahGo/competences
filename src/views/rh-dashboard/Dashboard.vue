<script setup>
import { ref, onMounted, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import { usersIcon, folderIcon, award, target } from '@/assets/svg'

const statsCardsData = ref([
    {
        title: 'Collaborateurs',
        icon: usersIcon,
        stat: '...',
        subtitle: 'Profils enregistrés',
    },
    {
        title: 'Réalisations',
        icon: folderIcon,
        stat: '...',
        subtitle: 'Toutes les réalisations',
    },
    {
        title: 'Compétences mobilisées',
        icon: award,
        stat: '...',
        subtitle: 'Compétences distinctes',
    },
    {
        title: 'Compétences attendues',
        icon: target,
        stat: '...',
        subtitle: "Référentiel d'attentes",
    }
])

const statsBars = ref([])

const colors = [
    '#5265f5',
    '#9a72ed',
    '#24bfb1',
    '#f6ad55',
    '#ed729e'
]

const collaborators = ref([])

const getCollaboratorsCount = async () => {
    const { data, error } = await supabase.rpc('get_collaborators_count')

    if (error) {
        console.error(error.message)
        return
    }
    statsCardsData.value[0].stat = data
}

const getRealizationsCount = async () => {
    const { count, error } = await supabase
        .from('situation')
        .select('*', { count: 'exact', head: true })

    if (error) {
        console.error(error.message)
        return
    }

    statsCardsData.value[1].stat = count
}

const getCompetencesMobiliseesCount = async () => {
    const { data, error } = await supabase
        .from('valider')
        .select('id_competence')

    if (error) {
        console.error(error.message)
        return
    }

    const competences = new Set(
        data.map(item => item.id_competence)
    )

    statsCardsData.value[2].stat = competences.size
}

const getCompetencesAttenduesCount = async () => {
    const { count, error } = await supabase
        .from('competence')
        .select('*', { count: 'exact', head: true })

    if (error) {
        console.error(error.message)
        return
    }

    statsCardsData.value[3].stat = count
}

const getStatsBars = async () => {
    const { data, error } = await supabase
        .rpc('get_competences_stats')

    if (error) {
        console.error(error.message)
        return
    }

    statsBars.value = data.map((item, index) => ({
        title: item.title,
        amount: Number(item.amount),
        color: colors[index % colors.length]
    }))
}

const maxAmount = computed(() => {
    return Math.max(
        1,
        ...statsBars.value.map(item => item.amount)
    )
})

// :::::::::::::::::::::::::::::::::::::::::::
// Par exemple :
// Identifiant	   |    Nom affiché	    |  Initiales
// -----------------------------------------------
// sophie.martin   |	Sophie Martin	|   SM
// -----------------------------------------------
// thomas_bernard  |	Thomas Bernard	|   TB
// -----------------------------------------------
// julie-petit	   |    Julie Petit	    |   JP 
// -----------------------------------------------
// :::::::::::::::::::::::::::::::::::::::::::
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

const getInitials = (name) => {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join('')
}
// Cette fonction calcule le nombre de périodes complètes de 24 heures écoulées depuis la dernière connexion.
const getDaysSince = (date) => {
    const now = new Date()
    const lastActivity = new Date(date)

    const difference = now - lastActivity

    return Math.max(
        0,
        Math.floor(difference / (1000 * 60 * 60 * 24))
    )
}

const getActiveCollaborators = async () => {
    const { data, error } = await supabase
        .rpc('get_active_collaborators')

    if (error) {
        console.error(error.message)
        return
    }

    collaborators.value = data.map((item, index) => {
        const name = formatName(item.name)

        return {
            id: item.id,
            name: name,
            initials: getInitials(name),
            realizations: Number(item.realizations),
            days: getDaysSince(item.last_activity),
            color: colors[index % colors.length]
        }
    })
}

onMounted(async () => {
    await Promise.all([
        getCollaboratorsCount(),
        getRealizationsCount(),
        getCompetencesMobiliseesCount(),
        getCompetencesAttenduesCount(),
        getStatsBars(),
        getActiveCollaborators()
    ])
})
</script>

<template>
    <div class="layout">

        <div class="sidebar">
        </div>

        <div class="rh-dashboard">

            <!-- Navbar -->
            <div class="navbar">
                <div class="breadcrumb">
                    <span>COMPÉTENCES</span>
                    <span>/</span>
                    <strong>Dashboard RH</strong>
                </div>

                <div class="navbar-actions">
                    <input type="search" placeholder="Rechercher dans l'application..." />

                    <button class="notification-btn">
                        Notifications
                    </button>

                    <div class="profile-avatar">
                        CM
                    </div>
                </div>
            </div>

            <div class="details">

                <!-- En-tête -->
                <div class="head">
                    <div>
                        <h1>Tableau de bord RH</h1>
                        <p>
                            Vue d'ensemble des collaborateurs et
                            des compétences de l'organisation.
                        </p>
                    </div>

                    <RouterLink to="/rh/collaborateur">
                        <span v-html="usersIcon"></span>
                        Voir les collaborateurs
                    </RouterLink>
                    <RouterLink to="/rh/newcollaborateur">
                        Créer un collaborateur
                    </RouterLink>
                </div>

                <!-- Cartes statistiques -->
                <div class="stats-cards">
                    <div v-for="{ title, icon, subtitle, stat } in statsCardsData" :key="title" class="stat-card">
                        <div class="stat-header">
                            <span>{{ title }}</span>
                            <span v-html="icon"></span>
                        </div>

                        <div class="stat-value">
                            {{ stat }}
                        </div>

                        <div class="stat-subtitle">
                            {{ subtitle }}
                        </div>
                    </div>
                </div>

                <div class="sub-details">

                    <!-- Partie gauche -->
                    <div class="left">

                        <div class="section-header">
                            <div>
                                <h2>Compétences les plus mobilisées</h2>
                                <p>Nombre d'utilisations des compétences par catégorie</p>
                            </div>

                            <span class="tag">
                                Vue globale
                            </span>
                        </div>

                        <div class="stats-bars">
                            <div v-for="{ title, color, amount } in statsBars" :key="title" class="bar-item">
                                <span>{{ amount }}</span>

                                <div class="bar" :style="{
                                    backgroundColor: color,
                                    width: '40px',
                                    height: `${(amount / maxAmount) * 150}px`
                                }">
                                </div>

                                <span>{{ title }}</span>
                            </div>

                            <p v-if="statsBars.length === 0">
                                Aucune compétence mobilisée.
                            </p>
                        </div>

                    </div>

                    <!-- Partie droite -->
                    <div class="right">

                        <div class="section-header">
                            <div>
                                <h2>Collaborateurs actifs</h2>
                                <p>Dernières connexions des collaborateurs</p>
                            </div>

                            <RouterLink to="/rh/collaborateur" class="view-all">
                                Voir tout →
                            </RouterLink>
                        </div>

                        <div class="collaborators-list">

                            <div v-for="collaborator in collaborators" :key="collaborator.id" class="collaborator">
                                <div class="collaborator-info">

                                    <div class="avatar" :style="{
                                        backgroundColor: collaborator.color
                                    }">
                                        {{ collaborator.initials }}
                                    </div>

                                    <div class="collaborator-details">
                                        <strong>
                                            {{ collaborator.name }}
                                        </strong>

                                        <p>
                                            {{ collaborator.realizations }}
                                            réalisations
                                        </p>
                                    </div>

                                </div>

                                <span class="last-update">
                                    {{ collaborator.days === 0
                                        ? "Aujourd'hui"
                                        : `Il y a ${collaborator.days} jour(s)`
                                    }}
                                </span>
                            </div>
                            <p v-if="collaborators.length === 0">
                                Aucun collaborateur actif.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>