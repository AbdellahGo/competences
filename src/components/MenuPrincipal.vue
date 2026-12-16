<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute, RouterLink } from 'vue-router'
import { supabase } from '@/lib/supabase'
import Icone from './Icone.vue'

const router = useRouter()
const route = useRoute()
const role = ref('')
const email = ref('')

// ---------------------------------------------------------------------------
// LIENS DU MENU — pour ajouter une page, il suffit d'ajouter une ligne ici.
// texte : libellé sur ordinateur · court : libellé de l'onglet sur téléphone
// icone : nom d'une icône de IconesSprite.vue
// prefixe (optionnel) : le lien est aussi souligné sur les pages qui commencent
//   par ce chemin (ex : le détail d'une réalisation souligne « Mes réalisations »)
// sousMenu (optionnel) : pages affichées au survol du lien
// L'ordre compte : les premiers liens restent visibles, les suivants passent
// automatiquement dans le panneau « Plus » quand il n'y a plus de place.
// ---------------------------------------------------------------------------
const LIENS_PAR_ROLE = {
  collaborateur: [
    { texte: 'Compétences', court: 'Compétences', icone: 'calques', vers: '/competences' },
    { texte: 'Suivi des compétences', court: 'Suivi', icone: 'cible', vers: '/collaborateur/SuiviCompetence' },
    { texte: 'Mes réalisations', court: 'Réalisations', icone: 'dossier', vers: '/collaborateur/realisations', prefixe: '/collaborateur/realisation' },
    { texte: 'Mon profil', court: 'Profil', icone: 'utilisateur', vers: '/profil' }
  ],
  rh: [
    { texte: 'Tableau de bord', court: 'Accueil', icone: 'accueil', vers: '/rh' },
    {
      texte: 'Collaborateurs', court: 'Équipe', icone: 'utilisateurs', vers: '/rh/collaborateur', prefixe: '/rh/collaborateur/',
      sousMenu: [
        { texte: 'Collaborateurs', icone: 'utilisateurs', vers: '/rh/collaborateur' },
        { texte: 'Créer un collaborateur', icone: 'utilisateur-ajout', vers: '/rh/newcollaborateur' },
        { texte: 'Synthèse globale', icone: 'grille', vers: '/rh/synthese' },
        { texte: 'Bilan des compétences', icone: 'calques', vers: '/rh/bilan' },
        { texte: 'Recherche et filtres', icone: 'recherche', vers: '/rh/recherche-filtres' },
        { texte: 'Compétences attendues', icone: 'cible', vers: '/rh/competences-attendues' }
      ]
    },
    { texte: 'Compétences', court: 'Compétences', icone: 'calques', vers: '/competences' },
    { texte: 'Mon profil', court: 'Profil', icone: 'utilisateur', vers: '/profil' }
  ]
}

// Nombre maximum d'entrées dans la barre (bouton « Plus » compris) selon la largeur d'écran.
// Mesuré pour que le logo, les liens, l'avatar et « Déconnexion » tiennent sur une ligne.
// (jusqu'à 640 px : barre d'onglets en bas de l'écran, même seuil que dans socle.css)
const PALIERS = [
  { jusqua: 640, max: 4 },
  { jusqua: 860, max: 3 },
  { jusqua: 1100, max: 4 },
  { jusqua: 1280, max: 5 },
  { jusqua: Infinity, max: 6 }
]

// Largeur de la fenêtre, mise à jour quand on la redimensionne (ou qu'on tourne le téléphone)
const largeur = ref(window.innerWidth)
const majTaille = () => { largeur.value = window.innerWidth }

const estTelephone = computed(() => largeur.value <= 640)

const liens = computed(() => {
  const liste = LIENS_PAR_ROLE[role.value] || []
  if (!estTelephone.value) return liste

  // Téléphone : pas de survol, donc les pages des sous-menus rejoignent le panneau « Plus »
  const sousPages = liste.flatMap(lien => (lien.sousMenu || []).filter(page => page.vers !== lien.vers))
  return [...liste, ...sousPages]
})
const maximum = computed(() => PALIERS.find(palier => largeur.value <= palier.jusqua).max)

// S'il y a trop de liens, on en garde (maximum - 1) et le dernier emplacement devient « Plus »
const liensVisibles = computed(() =>
  liens.value.length <= maximum.value ? liens.value : liens.value.slice(0, maximum.value - 1)
)
const liensPlus = computed(() =>
  liens.value.length <= maximum.value ? [] : liens.value.slice(maximum.value - 1)
)
// Un lien est souligné sur sa page exacte, sur les pages qui commencent par son préfixe,
// ou sur une page de son sous-menu
const estActif = (lien) =>
  route.path === lien.vers ||
  (lien.prefixe !== undefined && route.path.startsWith(lien.prefixe)) ||
  (lien.sousMenu !== undefined && lien.sousMenu.some(page => route.path === page.vers))

// Le bouton « Plus » est souligné si la page en cours est dans son panneau
const plusActif = computed(() => liensPlus.value.some(estActif))

const accueil = computed(() => (role.value === 'rh' ? '/rh' : '/collaborateur'))
const initiales = computed(() => email.value.slice(0, 2).toUpperCase())

// Panneau « Plus » : se ferme en changeant de page, avec Échap ou en cliquant à côté
const plusOuvert = ref(false)
watch(() => route.fullPath, () => { plusOuvert.value = false })
const fermerAvecEchap = (e) => { if (e.key === 'Escape') plusOuvert.value = false }

// Même lecture du rôle que dans le garde du routeur (user.role)
function lireSession(session) {
  role.value = session && session.user && session.user.role
    ? String(session.user.role).trim().toLowerCase()
    : ''
  email.value = session && session.user ? session.user.email || '' : ''
}

let abonnement = null

onMounted(async () => {
  window.addEventListener('resize', majTaille)
  window.addEventListener('keydown', fermerAvecEchap)

  const { data } = await supabase.auth.getSession()
  lireSession(data.session)

  // Met le menu à jour après une connexion ou une déconnexion
  abonnement = supabase.auth.onAuthStateChange((_evenement, session) => lireSession(session)).data.subscription
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', majTaille)
  window.removeEventListener('keydown', fermerAvecEchap)
  if (abonnement) abonnement.unsubscribe()
})

// Déconnexion (déplacée depuis Dashboard.vue pour être disponible sur toutes les pages)
const logout = async () => {
  const { error } = await supabase.auth.signOut()

  if (error) {
    alert('Erreur lors de la déconnexion : ' + error.message)
    return
  }

  await router.push({ name: 'login' })
}
</script>

<template>
  <header class="sc-entete-app">
    <nav class="sc-nav" aria-label="Menu principal">
      <RouterLink :to="accueil" class="sc-nav__logo">
        <!-- Logo de Justin, passé en blanc par un filtre CSS (voir .sc-nav__logo-img) -->
        <img class="sc-nav__logo-img" src="../assets/logo_SC.png" alt="Suivi Compétences" />
      </RouterLink>

      <!-- Sur téléphone, ces liens deviennent une barre d'onglets en bas de l'écran -->
      <div class="sc-nav__liens">
        <!-- active-class vide : c'est estActif() qui décide quel lien est souligné -->
        <div v-for="lien in liensVisibles" :key="lien.vers" class="sc-nav__entree">
          <RouterLink
            :to="lien.vers"
            class="sc-nav__lien"
            :class="{ 'est-actif': estActif(lien) }"
            active-class=""
            exact-active-class=""
          >
            <Icone :nom="lien.icone" class="sc-nav__icone" />
            <span class="sc-masque-mobile">{{ lien.texte }}</span>
            <span class="sc-visible-mobile">{{ lien.court }}</span>
            <Icone v-if="lien.sousMenu" nom="chevron" taille="petite" class="sc-nav__fleche sc-masque-mobile" />
          </RouterLink>

          <!-- Sous-menu : affiché au survol du lien (voir .sc-nav__sous-menu) -->
          <div v-if="lien.sousMenu && !estTelephone" class="sc-menu-plus sc-nav__sous-menu">
            <RouterLink
              v-for="page in lien.sousMenu"
              :key="page.vers"
              :to="page.vers"
              class="sc-menu-plus__lien"
              active-class=""
              exact-active-class="est-actif"
            >
              <Icone :nom="page.icone" />
              {{ page.texte }}
            </RouterLink>
          </div>
        </div>

        <!-- Bouton « Plus » : n'apparaît que s'il y a trop de pages pour la barre -->
        <div v-if="liensPlus.length > 0" class="sc-nav__plus-cadre">
          <button
            type="button"
            class="sc-nav__lien sc-nav__plus"
            :class="{ 'est-actif': plusActif, 'est-ouvert': plusOuvert }"
            :aria-expanded="plusOuvert"
            aria-controls="menu-plus"
            @click="plusOuvert = !plusOuvert"
          >
            <Icone nom="grille" class="sc-nav__icone" />
            Plus
            <Icone nom="chevron" taille="petite" class="sc-nav__plus-chevron sc-masque-mobile" />
          </button>

          <div v-show="plusOuvert" id="menu-plus" class="sc-menu-plus">
            <p class="sc-menu-plus__titre">Autres pages</p>
            <RouterLink
              v-for="lien in liensPlus"
              :key="lien.vers"
              :to="lien.vers"
              class="sc-menu-plus__lien"
              :class="{ 'est-actif': estActif(lien) }"
              active-class=""
              exact-active-class=""
            >
              <Icone :nom="lien.icone" />
              {{ lien.texte }}
            </RouterLink>
          </div>
        </div>
      </div>

      <!-- Voile derrière le panneau « Plus » : un clic à côté le ferme -->
      <div v-if="plusOuvert" class="sc-voile" @click="plusOuvert = false"></div>

      <span v-if="initiales" class="sc-avatar" :title="email">{{ initiales }}</span>

      <button type="button" class="sc-btn sc-btn--clair sc-btn--petit" aria-label="Déconnexion" @click="logout">
        <Icone nom="sortie" />
        <span class="sc-masque-mobile">Déconnexion</span>
      </button>
    </nav>
  </header>
</template>
