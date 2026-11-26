<script setup>
import { ref, onMounted, computed } from 'vue'
import { supabase } from '@/lib/supabase'
import Icone from '@/components/Icone.vue'
import RhNavBar from '@/components/RhNavBar.vue'
import RhSideBar from '@/components/RhSideBar.vue'

// icon = nom d'une icône du sprite Socle (voir components/IconesSprite.vue)
const statsCardsData = ref([
    {
        title: 'Collaborateurs',
        icon: 'utilisateurs',
        stat: '...',
        subtitle: 'Profils enregistrés',
    },
    {
        title: 'Réalisations',
        icon: 'dossier',
        stat: '...',
        subtitle: 'Toutes les réalisations',
    },
    {
        title: 'Compétences mobilisées',
        icon: 'medaille',
        stat: '...',
        subtitle: 'Compétences distinctes',
    },
    {
        title: 'Compétences attendues',
        icon: 'cible',
        stat: '...',
        subtitle: "Référentiel d'attentes",
    }
])

const statsBars = ref([])

// Couleurs de la charte Socle (variables définies dans assets/socle.css)
const colors = [
    'var(--sc-bleu)',
    'var(--sc-encre-2)',
    'var(--sc-vert)',
    'var(--sc-ambre)',
    'var(--sc-gris)'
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
    <div>
        <!-- Composants d'Abdellah (barre latérale et barre du haut RH) -->
        <RhSideBar/>
        <RhNavBar/>

        <!-- En-tête -->
        <div class="sc-entete-page">
            <div>
                <!-- Le fil d'Ariane est affiché par RhNavBar juste au-dessus -->
                <h1 class="sc-h1">Tableau de bord RH</h1>
                <p class="sc-texte-2">
                    Vue d'ensemble des collaborateurs et des compétences de l'organisation.
                </p>
            </div>

            <RouterLink to="/rh/collaborateur" class="sc-btn sc-btn--contour">
                <Icone nom="utilisateurs" />
                Voir les collaborateurs
            </RouterLink>
        </div>

        <div class="sc-pile sc-pile--large">

            <!-- Cartes statistiques -->
            <div class="sc-grille">
                <article v-for="{ title, icon, subtitle, stat } in statsCardsData" :key="title" class="sc-stat">
                    <div class="sc-stat__haut">
                        {{ title }}
                        <span class="sc-stat__icone"><Icone :nom="icon" /></span>
                    </div>
                    <div class="sc-stat__chiffre">{{ stat }}</div>
                    <div class="sc-stat__pied">{{ subtitle }}</div>
                </article>
            </div>

            <div class="sc-grille sc-grille--large">

                <!-- Partie gauche : graphique -->
                <section class="sc-carte">
                    <div class="sc-carte__entete">
                        <div>
                            <h2 class="sc-h3">Compétences les plus mobilisées</h2>
                            <p class="sc-texte-2">Nombre d'utilisations des compétences par catégorie</p>
                        </div>
                        <span class="sc-tag">Vue globale</span>
                    </div>

                    <div v-if="statsBars.length > 0" class="barres">
                        <div v-for="{ title, color, amount } in statsBars" :key="title" class="barre">
                            <span class="barre__valeur">{{ amount }}</span>
                            <div class="barre__piste">
                                <div class="barre__colonne" :style="{
                                    backgroundColor: color,
                                    height: `${(amount / maxAmount) * 150}px`
                                }"></div>
                            </div>
                            <span class="barre__titre">{{ title }}</span>
                        </div>
                    </div>

                    <div v-else class="sc-vide">
                        <Icone nom="calques" taille="grande" />
                        <p class="sc-vide__titre">Aucune compétence mobilisée</p>
                    </div>
                </section>

                <!-- Partie droite : collaborateurs actifs -->
                <section class="sc-carte">
                    <div class="sc-carte__entete">
                        <div>
                            <h2 class="sc-h3">Collaborateurs actifs</h2>
                            <p class="sc-texte-2">Dernières connexions des collaborateurs</p>
                        </div>
                        <RouterLink to="/rh/collaborateur" class="sc-lien">
                            Voir tout
                            <Icone nom="fleche" taille="petite" />
                        </RouterLink>
                    </div>

                    <ul v-if="collaborators.length > 0" class="sc-liste">
                        <li v-for="collaborator in collaborators" :key="collaborator.id" class="collaborateur">
                            <span class="sc-avatar" :style="{ backgroundColor: collaborator.color }">
                                {{ collaborator.initials }}
                            </span>

                            <div>
                                <div class="sc-competence__titre">{{ collaborator.name }}</div>
                                <div class="sc-texte-2">{{ collaborator.realizations }} réalisations</div>
                            </div>

                            <span class="sc-tag">
                                {{ collaborator.days === 0
                                    ? "Aujourd'hui"
                                    : `Il y a ${collaborator.days} jour(s)`
                                }}
                            </span>
                        </li>
                    </ul>

                    <div v-else class="sc-vide">
                        <Icone nom="utilisateurs" taille="grande" />
                        <p class="sc-vide__titre">Aucun collaborateur actif</p>
                    </div>
                </section>

            </div>
        </div>
    </div>
</template>

<style scoped>
/* Graphique en barres (propre à cette page) */
.barres {
    display: flex;
    gap: var(--sc-4);
    overflow-x: auto;
    padding-top: var(--sc-2);
}
.barre {
    flex: 1 0 64px;
    display: grid;
    justify-items: center;
    align-content: start;
    gap: var(--sc-2);
}
.barre__valeur { font: 700 18px var(--sc-police-titre); letter-spacing: -0.02em; }
.barre__piste { height: 150px; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
.barre__colonne { width: 100%; max-width: 44px; min-height: 4px; border-radius: 4px 4px 0 0; }
.barre__titre { font-size: 12px; line-height: 1.3; color: var(--sc-gris); text-align: center; }

/* Ligne d'un collaborateur */
.collaborateur {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: var(--sc-3);
    padding: var(--sc-3) 0;
    border-bottom: 1px solid var(--sc-ligne);
}
.collaborateur:last-child { border-bottom: 0; }
</style>
