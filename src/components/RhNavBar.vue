<script setup>
defineProps({
    title: {
        type: String,
        default: 'Dashboard RH'
    }
})
</script>

<template>
    <header class="navbar">

        <div class="breadcrumb">
            <span>COMPÉTENCES</span>
            <span>/</span>
            <strong>{{ title }}</strong>
        </div>

        <div class="navbar-actions">

            <input
                type="search"
                placeholder="Rechercher dans l'application..."
            />

            <button class="notification-btn" type="button">
                <i class="bi bi-bell"></i>
            </button>

            <div class="profile-avatar">
                CM
            </div>

        </div>

    </header>
</template>

<style scoped>
/* Style Socle (variables --sc-* de assets/socle.css) — le HTML d'Abdellah n'est pas modifié */

.navbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--sc-3) var(--sc-5);
    margin-bottom: var(--sc-5);
    /* Carte blanche, comme les autres blocs Socle, pour se détacher du fond papier */
    padding: 10px 10px 10px var(--sc-5);
    background: var(--sc-blanc);
    border: 1px solid var(--sc-ligne);
    border-radius: var(--sc-rayon-lg);
    box-shadow: 0 1px 0 var(--sc-ligne);
}

/* Fil d'Ariane : même style que les surtitres Socle */
.breadcrumb {
    display: flex;
    align-items: baseline;
    gap: var(--sc-2);
    font: 500 12px var(--sc-police-code);
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--sc-gris);
}
.breadcrumb strong {
    color: var(--sc-encre);
    font-weight: 600;
}

.navbar-actions {
    display: flex;
    align-items: center;
    gap: var(--sc-2);
    flex: 1 1 320px;
    justify-content: flex-end;
}

/* Recherche : champ "papier" Socle avec une loupe dessinée en CSS */
.navbar-actions input[type="search"] {
    flex: 1 1 auto;
    max-width: 360px;
    min-width: 0;
    height: 40px;
    padding: 0 14px 0 38px;
    border: 1.5px solid transparent;
    border-radius: var(--sc-rayon) var(--sc-rayon) 4px 4px;
    background-color: var(--sc-champ);
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2367677A' stroke-width='1.75' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-4-4'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: 12px center;
    background-size: 18px;
    box-shadow: inset 0 -2px 0 var(--sc-ligne-forte);
    color: var(--sc-encre);
    font: 14px var(--sc-police);
    transition: background-color var(--sc-transition), border-color var(--sc-transition), box-shadow var(--sc-transition);
}
.navbar-actions input[type="search"]::placeholder { color: #8F8B98; }
.navbar-actions input[type="search"]:hover { background-color: var(--sc-champ-survol); }
.navbar-actions input[type="search"]:focus {
    outline: none;
    background-color: var(--sc-blanc);
    border-color: var(--sc-bleu);
    border-radius: var(--sc-rayon);
    box-shadow: 0 0 0 4px var(--sc-bleu-pale);
}

/* Bouton Notifications : bouton "contour" Socle avec une cloche dessinée en CSS */
.notification-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--sc-2);
    height: 40px;
    padding: 0 14px 0 38px;
    border: 1.5px solid var(--sc-ligne-forte);
    border-radius: var(--sc-rayon);
    background: var(--sc-blanc) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23161A33' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 16V11a6 6 0 0 1 12 0v5l2 2H4z'/%3E%3Cpath d='M10 21h4'/%3E%3C/svg%3E") no-repeat 12px center / 18px;
    color: var(--sc-encre);
    font: 600 14px var(--sc-police);
    white-space: nowrap;
    cursor: pointer;
    transition: border-color var(--sc-transition), background-color var(--sc-transition);
}
.notification-btn:hover { border-color: var(--sc-encre); background-color: var(--sc-champ); }

/* Avatar rond, comme dans le menu */
.profile-avatar {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--sc-encre);
    color: var(--sc-papier);
    font: 600 13px var(--sc-police-code);
}

/* Téléphone : la recherche prend toute la largeur, le bouton garde sa cloche */
@media (max-width: 640px) {
    .navbar-actions { flex-basis: 100%; }
    .navbar-actions input[type="search"] { max-width: none; }
    .notification-btn { width: 40px; padding: 0; font-size: 0; background-position: center; }
}
</style>