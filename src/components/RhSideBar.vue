<script setup>
import {home, usersIcon, analytics, search, target, gear, logout} from "@/assets/svg"
const sideLink = [
    {
        icon: home,
        title: 'Accueil RH',
        link: '/rh',
    },
    {
        icon: usersIcon,
        title: 'Collaborateurs',
        link: '/rh/collaborateur',
    },
    {
        icon: analytics,
        title: 'Synthèse globale',
        link: '/rh/synthese',
    },
    {
        icon: search,
        title: 'Recherche et filtres',
        link: '/rh/recherche-filtres',
    },
    {
        icon: target,
        title: 'Compétences attendues',
        link: '/rh/competences-attendues',
    },
    {
        icon: gear,
        title: 'Paramètres',
        link: '/rh/parametres',
    },
]
</script>

<template>
    <aside class="sidebar">

        <!-- Logo -->
        <div class="brand">
            <div class="logo">C</div>

            <div>
                <h3>COMPÉTENCES</h3>
                <p>Valorisez vos savoir-faire</p>
            </div>
        </div>

        <hr>

        <h5 class="section-title">
            ESPACE RESSOURCES HUMAINES
        </h5>

        <!-- Navigation -->
        <ul class="navigation">
            <li v-for="{ icon, title, link } in sideLink" :key="link">

                <RouterLink :to="link">
                    <span v-html="icon"></span>
                    <span>{{ title }}</span>
                </RouterLink>

            </li>
        </ul>

        <!-- Partie inférieure -->
        <div class="sidebar-bottom">

            <hr>

            <div class="profile">
                <span class="avatar">CM</span>

                <div>
                    <strong>Camille Martin</strong>
                    <p>Administratrice RH</p>
                </div>
            </div>

            <button type="button" class="logout">
                <span v-html="logout"></span>
                Déconnexion
            </button>

        </div>

    </aside>
</template>

<style scoped>
.sidebar {
    width: 20%;
    min-height: 100vh;
    box-sizing: border-box;
    background: #172740;
    color: #c3cde0;
    padding: 20px 15px;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
}

.brand, .profile {
    display: flex;
    align-items: center;
    gap: 12px;
}

.logo, .avatar {
    padding: 10px;
    border-radius: 10px;
    background: #6366f1;
    color: white;
    font-weight: bold;
}

.brand h3 {
    font-size: 15px;
    color: white;
    margin: 0;
}

.brand p, .profile p {
    font-size: 11px;
    margin: 4px 0;
    color: #94a3b8;
}

hr {
    width: 100%;
    border: 0;
    border-top: 1px solid #34445c;
    margin: 24px 0;
}

.section-title {
    font-size: 11px;
    letter-spacing: 1px;
    color: #94a3b8;
}

.navigation {
    list-style: none;
    padding: 0;
    margin: 10px 0;
}

.navigation a, .logout {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 8px;
    color: inherit;
    text-decoration: none;
    font-size: 13px;
}

.navigation a:hover,
.navigation a.router-link-exact-active {
    background: #304570;
    color: white;
}

.sidebar-bottom {
    margin-top: auto;
}

.avatar {
    background: #eadcff;
    color: #8055c9;
}

.logout {
    background: transparent;
    border: none;
    cursor: pointer;
    margin-top: 15px;
    width: 100%;
}

.logout:hover {
    background: #304570;
}
</style>