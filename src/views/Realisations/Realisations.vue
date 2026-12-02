<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../../lib/supabase'
import Icone from '@/components/Icone.vue'
import dejavuSansUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
import dejavuSansBoldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'

// ==================== Code déjà présent : gestion et affichage des réalisations ====================
const realisations = ref([])
const chargement = ref(true)
const erreur = ref('')

// --------------------------------------- Suppression ---------------------------------------
const erreurSuppression = ref('')
const suppressionEnCours = ref(false)

const supprimerRealisation = async (realisation) => {
    // Demande une confirmation avant toute suppression définitive.
    const confirmation = window.confirm(
        'Voulez-vous vraiment supprimer la réalisation "' + realisation.nom + '" ?'
    )

    if (!confirmation) {
        return
    }

    erreurSuppression.value = ''
    suppressionEnCours.value = true

    // Vérifie la session, puis confirme que la réalisation appartient à l'utilisateur connecté.
    const { data: authData, error: authError } = await supabase.auth.getUser()

    if (authError) {
        erreurSuppression.value = 'Impossible de vérifier votre session : ' + authError.message
        suppressionEnCours.value = false
        return
    }

    if (!authData.user) {
        erreurSuppression.value = 'Aucun utilisateur connecté.'
        suppressionEnCours.value = false
        return
    }

    const { data: realisationVerifiee, error: verificationError } = await supabase
        .from('situation')
        .select('id_situation')
        .eq('id_situation', realisation.id_situation)
        .eq('id_utilisateur', authData.user.id)
        .maybeSingle()

    if (verificationError) {
        erreurSuppression.value =
            'Impossible de vérifier la réalisation : ' + verificationError.message
        suppressionEnCours.value = false
        return
    }

    if (!realisationVerifiee) {
        erreurSuppression.value =
            'Cette réalisation est introuvable ou ne vous appartient pas.'
        suppressionEnCours.value = false
        return
    }

    // Supprime d'abord les associations pour respecter les clés étrangères éventuelles.
    const { error: liaisonsError } = await supabase
        .from('valider')
        .delete()
        .eq('id_situation', realisationVerifiee.id_situation)

    if (liaisonsError) {
        erreurSuppression.value =
            'Impossible de supprimer les compétences associées : ' + liaisonsError.message
        suppressionEnCours.value = false
        return
    }

    // Le filtre par utilisateur complète les règles RLS côté base de données.
    const { data: realisationSupprimee, error: suppressionError } = await supabase
        .from('situation')
        .delete()
        .eq('id_situation', realisationVerifiee.id_situation)
        .eq('id_utilisateur', authData.user.id)
        .select('id_situation')
        .maybeSingle()

    if (suppressionError) {
        erreurSuppression.value =
            'Les compétences ont été retirées, mais la réalisation n’a pas pu être supprimée : ' +
            suppressionError.message
        suppressionEnCours.value = false
        return
    }

    if (!realisationSupprimee) {
        erreurSuppression.value =
            'Les compétences ont été retirées, mais la réalisation n’a pas été supprimée.'
        suppressionEnCours.value = false
        return
    }

    // Retire la ligne du tableau uniquement après confirmation de la suppression en base.
    realisations.value = realisations.value.filter(
        (item) => item.id_situation !== realisationSupprimee.id_situation
    )
    suppressionEnCours.value = false
}

// --------------------------------------- Affichage ---------------------------------------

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

// ===================================================================================================================================
// =============================================== Ajout : génération du portfolio PDF ===============================================
// ===================================================================================================================================
const exportEnCours = ref(false)
const erreurExport = ref('')

const formaterDate = (date) => {
    if (!date) {
        return '—'
    }

    const dateLocale = new Date(String(date) + 'T00:00:00')

    if (Number.isNaN(dateLocale.getTime())) {
        return String(date)
    }

    return dateLocale.toLocaleDateString('fr-FR')
}

const exporterPortfolio = async () => {
    erreurExport.value = ''
    exportEnCours.value = true

    // Appelle la fonction PostgreSQL qui renvoie le referentiel et les realisations du collaborateur.
    const { data, error: erreurRpc } = await supabase.rpc('export_portfolio')

    if (erreurRpc) {
        erreurExport.value = 'Impossible de récupérer les données du portfolio : ' + erreurRpc.message
        exportEnCours.value = false
        return
    }

    // Verifie la forme du JSON renvoye avant de construire les tableaux.
    if (
        !data ||
        !Array.isArray(data.categories) ||
        !Array.isArray(data.competences) ||
        !Array.isArray(data.realisations)
    ) {
        erreurExport.value = 'La fonction export_portfolio a renvoyé des données incomplètes.'
        exportEnCours.value = false
        return
    }

    // Privilégie le profil renvoyé par le RPC, puis les métadonnées du compte Supabase.
    const { data: sessionData } = await supabase.auth.getUser()
    const metadata = sessionData?.user?.user_metadata || {}
    const profil = data.collaborateur || data.utilisateur || data.profil || {}

    const nom = String(profil.nom || metadata.nom || metadata.last_name || '').trim()
    const prenom = String(profil.prenom || metadata.prenom || metadata.first_name || '').trim()

    // Affiche le nom en majuscules, puis le prénom.
    const identiteCollaborateur = [
        nom.toLocaleUpperCase('fr-FR'),
        prenom
    ].filter(Boolean).join(' ') ||
        profil.nom_complet ||
        metadata.full_name ||
        'Collaborateur Inconnu'

    try {
        // Charge les dépendances uniquement si l'utilisateur demande l'export PDF.
        const { jsPDF } = await import('jspdf')

        const documentPdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        })
        const largeurPage = documentPdf.internal.pageSize.getWidth()
        const hauteurPage = documentPdf.internal.pageSize.getHeight()

        // Intègre une police TTF pour conserver les accents dans tous les lecteurs PDF.
        const ajouterPolicePdf = async (urlPolice, nomFichier, style) => {
            const reponsePolice = await fetch(urlPolice)
            if (!reponsePolice.ok) {
                throw new Error('Impossible de charger la police du PDF.')
            }

            const octetsPolice = new Uint8Array(await reponsePolice.arrayBuffer())
            let donneesPolice = ''

            for (let debut = 0; debut < octetsPolice.length; debut += 32768) {
                const morceau = octetsPolice.subarray(
                    debut,
                    Math.min(debut + 32768, octetsPolice.length)
                )
                donneesPolice += String.fromCharCode(...morceau)
            }

            documentPdf.addFileToVFS(nomFichier, btoa(donneesPolice))
            documentPdf.addFont(nomFichier, 'PortfolioSans', style)
        }

        await ajouterPolicePdf(dejavuSansUrl, 'DejaVuSans.ttf', 'normal')
        await ajouterPolicePdf(dejavuSansBoldUrl, 'DejaVuSans-Bold.ttf', 'bold')

        const marge = 7
        const largeurRealisation = 60
        const largeurPeriode = 27
        const largeurCompetenceMinimum = 5.2
        const largeurTableau = largeurPage - (marge * 2)
        const largeurCompetencesDisponible = largeurTableau - largeurRealisation - largeurPeriode
        const nombreCompetencesParPage = Math.max(
            1,
            Math.floor(largeurCompetencesDisponible / largeurCompetenceMinimum)
        )
        const largeurCompetence = Math.min(
            8,
            largeurCompetencesDisponible / Math.min(
                data.competences.length || 1,
                nombreCompetencesParPage
            )
        )
        const hauteurEnteteBloc = 10
        const hauteurEnteteCategorie = 9
        const hauteurEnteteCompetence = 46
        const debutEntete = 21
        const debutCorps =
            debutEntete + hauteurEnteteBloc + hauteurEnteteCategorie + hauteurEnteteCompetence
        const basCorps = hauteurPage - 14
        // Trie le référentiel par catégorie, puis conserve les compétences sans catégorie à la fin.
        const competencesTriees = []

        const ajouterCompetenceTries = (competence) => {
            let categorieCompetence = null
            let blocCompetence = null

            if (competence.categorie && competence.categorie.id !== undefined) {
                categorieCompetence = data.categories.find(
                    (categorie) => String(categorie.id) === String(competence.categorie.id)
                )
            }

            if (!categorieCompetence && competence.id_categorie !== null) {
                categorieCompetence = data.categories.find(
                    (categorie) => String(categorie.id) === String(competence.id_categorie)
                )
            }

            if (competence.bloc && competence.bloc.id !== undefined) {
                blocCompetence = data.categories.find(
                    (categorie) => String(categorie.id) === String(competence.bloc.id)
                )
            }

            if (!blocCompetence && categorieCompetence) {
                if (categorieCompetence.categorie_parent) {
                    blocCompetence = categorieCompetence.categorie_parent
                } else if (categorieCompetence.id_categorie_parent !== null) {
                    blocCompetence = data.categories.find(
                        (categorie) =>
                            String(categorie.id) ===
                            String(categorieCompetence.id_categorie_parent)
                    )
                }
            }

            competencesTriees.push({
                ...competence,
                exportCategorie: categorieCompetence,
                exportBloc: blocCompetence
            })
        }

        data.categories.forEach((categorie) => {
            data.competences.forEach((competence) => {
                let idCategorie = competence.id_categorie
                if (competence.categorie && competence.categorie.id !== undefined) {
                    idCategorie = competence.categorie.id
                }

                if (String(idCategorie) === String(categorie.id)) {
                    ajouterCompetenceTries(competence)
                }
            })
        })

        data.competences.forEach((competence) => {
            let idCategorie = competence.id_categorie
            if (competence.categorie && competence.categorie.id !== undefined) {
                idCategorie = competence.categorie.id
            }

            const categorieExiste = data.categories.some(
                (categorie) => String(categorie.id) === String(idCategorie)
            )

            if (!categorieExiste) {
                ajouterCompetenceTries(competence)
            }
        })

        // Prépare les réalisations et limite la description pour garder des lignes imprimables.
        const lignesPortfolio = []
        documentPdf.setFont('PortfolioSans', 'normal')
        documentPdf.setFontSize(6)

        data.realisations.forEach((realisation) => {
            let description = ''
            if (realisation.description) {
                description = String(realisation.description).replace(/\s+/g, ' ').trim()
            }

            let contexte = ''
            if (realisation.type) {
                contexte = String(realisation.type)
            }
            if (realisation.source) {
                if (contexte) {
                    contexte += ' · '
                }
                contexte += String(realisation.source)
            }

            const nom = realisation.nom ? String(realisation.nom) : 'Réalisation sans nom'
            const nomLignes = documentPdf.splitTextToSize(nom, largeurRealisation - 4).slice(0, 2)
            const descriptionLignes = description
                ? documentPdf.splitTextToSize(description, largeurRealisation - 4).slice(0, 2)
                : []
            const contexteLignes = contexte
                ? documentPdf.splitTextToSize(contexte, largeurRealisation - 4).slice(0, 2)
                : []
            let hauteurLigne =
                4 +
                (nomLignes.length * 3.2) +
                (descriptionLignes.length * 2.8) +
                (contexteLignes.length * 2.6)

            if (hauteurLigne < 13) {
                hauteurLigne = 13
            }
            if (hauteurLigne > 25) {
                hauteurLigne = 25
            }

            let periode = formaterDate(realisation.date_debut)
            if (realisation.date_fin) {
                periode += '\nau ' + formaterDate(realisation.date_fin)
            } else {
                periode += '\nEn cours'
            }

            const competencesAssociees = []
            if (Array.isArray(realisation.competence_ids)) {
                realisation.competence_ids.forEach((id) => {
                    competencesAssociees.push(String(id))
                })
            }

            lignesPortfolio.push({
                nomLignes: nomLignes,
                descriptionLignes: descriptionLignes,
                contexteLignes: contexteLignes,
                periode: periode,
                competencesAssociees: competencesAssociees,
                hauteur: hauteurLigne
            })
        })

        if (lignesPortfolio.length === 0) {
            lignesPortfolio.push({
                nomLignes: ['Aucune réalisation enregistrée'],
                descriptionLignes: [],
                contexteLignes: [],
                periode: '',
                competencesAssociees: [],
                hauteur: 13
            })
        }

        const tranchesCompetences = []
        if (competencesTriees.length === 0) {
            tranchesCompetences.push([])
        } else {
            for (
                let debut = 0;
                debut < competencesTriees.length;
                debut += nombreCompetencesParPage
            ) {
                tranchesCompetences.push(
                    competencesTriees.slice(debut, debut + nombreCompetencesParPage)
                )
            }
        }

        const dessinerEntete = (competencesPage, numeroTranche) => {
            documentPdf.setFillColor(22, 42, 63)
            documentPdf.rect(0, 0, largeurPage, 16, 'F')
            documentPdf.setTextColor(255, 255, 255)
            documentPdf.setFont('PortfolioSans', 'bold')
            documentPdf.setFontSize(10)
            documentPdf.text('PORTFOLIO - ' + identiteCollaborateur, marge, 7)
            documentPdf.setFont('PortfolioSans', 'normal')
            documentPdf.setFontSize(7)
            documentPdf.text(
                'Généré le ' + new Date().toLocaleDateString('fr-FR'),
                largeurPage - marge,
                7,
                { align: 'right' }
            )
            documentPdf.text(
                'Compétences ' +
                (numeroTranche + 1) +
                ' / ' +
                tranchesCompetences.length,
                largeurPage - marge,
                12,
                { align: 'right' }
            )

            const xCompetences = marge + largeurRealisation + largeurPeriode
            const hauteurEntete =
                hauteurEnteteBloc + hauteurEnteteCategorie + hauteurEnteteCompetence

            // Les colonnes de réalisation et période occupent les deux rangées d'entête.
            documentPdf.setFillColor(235, 241, 246)
            documentPdf.setDrawColor(190, 202, 213)
            documentPdf.rect(
                marge,
                debutEntete,
                largeurRealisation,
                hauteurEntete,
                'FD'
            )
            documentPdf.rect(
                marge + largeurRealisation,
                debutEntete,
                largeurPeriode,
                hauteurEntete,
                'FD'
            )
            documentPdf.setTextColor(22, 42, 63)
            documentPdf.setFont('PortfolioSans', 'bold')
            documentPdf.setFontSize(8)
            documentPdf.text(
                documentPdf.splitTextToSize(
                    'Réalisation / contexte',
                    largeurRealisation - 6
                ),
                marge + 3,
                debutEntete + 9
            )
            documentPdf.text(
                documentPdf.splitTextToSize('Période', largeurPeriode - 4),
                marge + largeurRealisation + 2,
                debutEntete + 9
            )

            if (competencesPage.length === 0) {
                documentPdf.setFillColor(235, 241, 246)
                documentPdf.rect(
                    xCompetences,
                    debutEntete,
                    largeurCompetencesDisponible,
                    hauteurEntete,
                    'FD'
                )
                documentPdf.setFont('PortfolioSans', 'normal')
                documentPdf.setFontSize(8)
                documentPdf.text(
                    'Aucune compétence dans le référentiel',
                    xCompetences + (largeurCompetencesDisponible / 2),
                    debutEntete + (hauteurEntete / 2),
                    { align: 'center' }
                )
                return
            }

            // Dessine les bandeaux parent et catégorie en fusionnant les colonnes adjacentes.
            const dessinerGroupesEntete = (propriete, y, hauteur, couleur) => {
                let indexCompetence = 0

                while (indexCompetence < competencesPage.length) {
                    const groupeCourant = competencesPage[indexCompetence][propriete]
                    let idGroupe = 'sans-' + propriete
                    if (groupeCourant && groupeCourant.id !== undefined) {
                        idGroupe = String(groupeCourant.id)
                    }

                    let finGroupe = indexCompetence + 1
                    while (finGroupe < competencesPage.length) {
                        const groupeSuivant = competencesPage[finGroupe][propriete]
                        let idGroupeSuivant = 'sans-' + propriete
                        if (groupeSuivant && groupeSuivant.id !== undefined) {
                            idGroupeSuivant = String(groupeSuivant.id)
                        }

                        if (idGroupeSuivant !== idGroupe) {
                            break
                        }
                        finGroupe += 1
                    }

                    let libelle = 'Sans catégorie'
                    let code = ''
                    if (groupeCourant) {
                        libelle = groupeCourant.nom
                        if (groupeCourant.code) {
                            code = String(groupeCourant.code)
                        }
                    }

                    const xGroupe = xCompetences + (indexCompetence * largeurCompetence)
                    const largeurGroupe = (finGroupe - indexCompetence) * largeurCompetence

                    documentPdf.setFillColor(couleur[0], couleur[1], couleur[2])
                    documentPdf.setDrawColor(190, 202, 213)
                    documentPdf.rect(xGroupe, y, largeurGroupe, hauteur, 'FD')

                    documentPdf.setTextColor(22, 42, 63)
                    documentPdf.setFont('PortfolioSans', 'bold')
                    documentPdf.setFontSize(6)

                    let texteGroupe = libelle
                    if (code) {
                        texteGroupe = code + ' - ' + libelle
                    }
                    if (largeurGroupe < 16 && code) {
                        texteGroupe = code
                    }

                    const lignesGroupe = documentPdf
                        .splitTextToSize(texteGroupe, Math.max(largeurGroupe - 2, 3))
                        .slice(0, 2)
                    const hauteurTexte = lignesGroupe.length * 2.5
                    documentPdf.text(
                        lignesGroupe,
                        xGroupe + (largeurGroupe / 2),
                        y + ((hauteur - hauteurTexte) / 2) + 2,
                        { align: 'center' }
                    )

                    indexCompetence = finGroupe
                }
            }

            dessinerGroupesEntete(
                'exportBloc',
                debutEntete,
                hauteurEnteteBloc,
                [218, 231, 240]
            )
            dessinerGroupesEntete(
                'exportCategorie',
                debutEntete + hauteurEnteteBloc,
                hauteurEnteteCategorie,
                [235, 241, 246]
            )

            // Affiche chaque libellé de compétence verticalement dans sa propre colonne.
            competencesPage.forEach((competence, indexCompetence) => {
                const x = xCompetences + (indexCompetence * largeurCompetence)
                let libelle = competence.nom ? String(competence.nom) : 'Compétence'

                if (competence.code) {
                    libelle = String(competence.code) + ' - ' + libelle
                }
                if (libelle.length > 52) {
                    libelle = libelle.slice(0, 49) + '...'
                }

                const yEnteteCompetence =
                    debutEntete + hauteurEnteteBloc + hauteurEnteteCategorie
                const centreEnteteCompetence =
                    yEnteteCompetence + (hauteurEnteteCompetence / 2)
                let largeurLibelle = documentPdf.getTextWidth(libelle)

                // Raccourcit le texte uniquement s'il depasse la hauteur imprimable de la colonne.
                while (
                    largeurLibelle > hauteurEnteteCompetence - 4 &&
                    libelle.length > 4
                ) {
                    libelle = libelle.slice(0, -4) + '...'
                    largeurLibelle = documentPdf.getTextWidth(libelle)
                }

                documentPdf.setFillColor(248, 250, 252)
                documentPdf.setDrawColor(190, 202, 213)
                documentPdf.rect(
                    x,
                    yEnteteCompetence,
                    largeurCompetence,
                    hauteurEnteteCompetence,
                    'FD'
                )
                documentPdf.setTextColor(22, 42, 63)
                // Helvetica utilise l'encodage WinAnsi de jsPDF, qui prend en charge les accents français.
                documentPdf.setFont('PortfolioSans', 'normal')
                documentPdf.setFontSize(5)
                documentPdf.text(
                    libelle,
                    x + (largeurCompetence / 2),
                    centreEnteteCompetence + (largeurLibelle / 2),
                    { angle: 90 }
                )
            })
        }

        // Chaque page contient la même matrice; seules les colonnes changent si le référentiel est large.
        let premierePage = true
        let nombrePages = 0

        tranchesCompetences.forEach((competencesPage, numeroTranche) => {
            let indexLigne = 0

            while (indexLigne < lignesPortfolio.length) {
                if (!premierePage) {
                    documentPdf.addPage('a4', 'landscape')
                }
                premierePage = false
                nombrePages += 1

                dessinerEntete(competencesPage, numeroTranche)

                let y = debutCorps
                const largeurMatrice =
                    largeurRealisation +
                    largeurPeriode +
                    (competencesPage.length * largeurCompetence)

                while (
                    indexLigne < lignesPortfolio.length &&
                    y + lignesPortfolio[indexLigne].hauteur <= basCorps
                ) {
                    const ligne = lignesPortfolio[indexLigne]
                    const hauteurLigne = ligne.hauteur
                    const fond = indexLigne % 2 === 0 ? [255, 255, 255] : [246, 249, 251]

                    documentPdf.setFillColor(fond[0], fond[1], fond[2])
                    documentPdf.setDrawColor(205, 215, 223)
                    documentPdf.rect(marge, y, largeurMatrice, hauteurLigne, 'FD')
                    documentPdf.line(
                        marge + largeurRealisation,
                        y,
                        marge + largeurRealisation,
                        y + hauteurLigne
                    )
                    documentPdf.line(
                        marge + largeurRealisation + largeurPeriode,
                        y,
                        marge + largeurRealisation + largeurPeriode,
                        y + hauteurLigne
                    )

                    documentPdf.setTextColor(22, 42, 63)
                    documentPdf.setFont('PortfolioSans', 'bold')
                    documentPdf.setFontSize(6.8)
                    documentPdf.text(ligne.nomLignes, marge + 2, y + 4)

                    let hauteurTexte = ligne.nomLignes.length * 3.2
                    if (ligne.descriptionLignes.length > 0) {
                        documentPdf.setFont('PortfolioSans', 'normal')
                        documentPdf.setFontSize(5.8)
                        documentPdf.setTextColor(72, 87, 100)
                        documentPdf.text(
                            ligne.descriptionLignes,
                            marge + 2,
                            y + 4 + hauteurTexte
                        )
                        hauteurTexte += ligne.descriptionLignes.length * 2.8
                    }

                    if (ligne.contexteLignes.length > 0) {
                        documentPdf.setFont('PortfolioSans', 'normal')
                        documentPdf.setFontSize(5.5)
                        documentPdf.setTextColor(88, 105, 118)
                        documentPdf.text(
                            ligne.contexteLignes,
                            marge + 2,
                            y + 4 + hauteurTexte
                        )
                    }

                    documentPdf.setFont('PortfolioSans', 'normal')
                    documentPdf.setFontSize(6)
                    documentPdf.setTextColor(45, 59, 71)
                    const lignesPeriode = ligne.periode.split('\n')
                    documentPdf.text(
                        lignesPeriode,
                        marge + largeurRealisation + (largeurPeriode / 2),
                        y + (hauteurLigne / 2) - ((lignesPeriode.length - 1) * 2),
                        { align: 'center' }
                    )

                    competencesPage.forEach((competence, indexCompetence) => {
                        const x =
                            marge +
                            largeurRealisation +
                            largeurPeriode +
                            (indexCompetence * largeurCompetence)
                        documentPdf.line(x, y, x, y + hauteurLigne)

                        if (
                            ligne.competencesAssociees.includes(String(competence.id))
                        ) {
                            documentPdf.setFillColor(218, 242, 234)
                            documentPdf.rect(
                                x,
                                y,
                                largeurCompetence,
                                hauteurLigne,
                                'F'
                            )
                            documentPdf.setTextColor(13, 105, 83)
                            documentPdf.setFont('PortfolioSans', 'bold')
                            documentPdf.setFontSize(7)
                            documentPdf.text(
                                'X',
                                x + (largeurCompetence / 2),
                                y + (hauteurLigne / 2) + 2,
                                { align: 'center' }
                            )
                            documentPdf.setDrawColor(205, 215, 223)
                            documentPdf.rect(x, y, largeurCompetence, hauteurLigne)
                        }
                    })

                    documentPdf.line(
                        marge + largeurRealisation + largeurPeriode +
                        (competencesPage.length * largeurCompetence),
                        y,
                        marge + largeurRealisation + largeurPeriode +
                        (competencesPage.length * largeurCompetence),
                        y + hauteurLigne
                    )

                    y += hauteurLigne
                    indexLigne += 1
                }

                // Garantit l'avancement même si une ligne est plus haute que l'espace disponible.
                if (indexLigne < lignesPortfolio.length && y === debutCorps) {
                    indexLigne += 1
                }
            }
        })

        // Numérote les pages après le rendu pour afficher le total définitif.
        for (let numeroPage = 1; numeroPage <= nombrePages; numeroPage += 1) {
            documentPdf.setPage(numeroPage)
            documentPdf.setDrawColor(205, 215, 223)
            documentPdf.line(marge, hauteurPage - 9, largeurPage - marge, hauteurPage - 9)
            documentPdf.setTextColor(88, 105, 118)
            documentPdf.setFont('PortfolioSans', 'normal')
            documentPdf.setFontSize(7)
            documentPdf.text(
                'Portfolio de compétences · Réalisations et référentiel',
                marge,
                hauteurPage - 4
            )
            documentPdf.text(
                'Page ' + numeroPage + ' / ' + nombrePages,
                largeurPage - marge,
                hauteurPage - 4,
                { align: 'right' }
            )
        }

        const dateFichier = new Date().toISOString().slice(0, 10)
        documentPdf.save('portfolio-competences-' + dateFichier + '.pdf')
    } catch (erreurGeneration) {
        let detailErreur = 'Erreur inconnue.'

        if (erreurGeneration instanceof Error) {
            detailErreur = erreurGeneration.message
        }

        erreurExport.value = 'La génération du PDF a échoué : ' + detailErreur
    } finally {
        exportEnCours.value = false
    }
}
</script>

<template>
    <div>
        <div class="sc-entete-page">
            <div>
                <p class="sc-surtitre">Réalisations</p>
                <h1 class="sc-h1">Mes réalisations</h1>
                <p class="sc-texte-2">Retrouvez, consultez et modifiez les réalisations que vous avez enregistrées.</p>
            </div>

            <div style="display: flex; gap: 0.75rem;">
                <RouterLink class="sc-btn sc-btn--accent" to="/collaborateur/newrealisations">
                    <Icone nom="plus" />
                    Nouvelle réalisation
                </RouterLink>
                <button class="sc-btn sc-btn--contour" type="button" :disabled="exportEnCours"
                    @click="exporterPortfolio">
                    <span v-if="exportEnCours">Génération du PDF...</span>
                    <span v-else>Exporter en PDF</span>
                </button>
            </div>
        </div>

        <p v-if="chargement" class="sc-texte-2">Chargement des réalisations…</p>

        <div v-else-if="erreur" class="sc-alerte sc-alerte--erreur" role="alert">
            <Icone nom="erreur" />
            <div>{{ erreur }}</div>
        </div>

        <div v-else class="sc-pile">
            <div v-if="erreurSuppression" class="sc-alerte sc-alerte--erreur" role="alert">
                <Icone nom="erreur" />
                <div>{{ erreurSuppression }}</div>
            </div>

            <div v-if="erreurExport" class="sc-alerte sc-alerte--erreur" role="alert">
                <Icone nom="erreur" />
                <div>{{ erreurExport }}</div>
            </div>

            <!-- Aucune réalisation -->
            <div v-if="realisations.length === 0" class="sc-vide">
                <Icone nom="dossier" taille="grande" />
                <p class="sc-vide__titre">Aucune réalisation trouvée</p>
                <p>Ajoutez votre première réalisation pour la relier aux compétences du référentiel.</p>
                <RouterLink class="sc-btn sc-btn--contour sc-btn--petit" to="/collaborateur/newrealisations">
                    <Icone nom="plus" />
                    Ajouter une réalisation
                </RouterLink>
            </div>

            <!-- Tableau des réalisations -->
            <div v-else class="sc-tableau-cadre">
                <table class="sc-tableau">
                    <thead>
                        <tr>
                            <th>Réalisation</th>
                            <th>Type</th>
                            <th>Période</th>
                            <th>Source</th>
                            <th class="realisations__col-actions">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="realisation in realisations" :key="realisation.id_situation">
                            <td class="realisations__col-nom">
                                <RouterLink class="realisations__nom"
                                    :to="{ name: 'voir-realisation', params: { id: realisation.id_situation } }">
                                    {{ realisation.nom }}
                                </RouterLink>
                                <span class="sc-texte-2 sc-tronque-2">{{ realisation.description }}</span>
                            </td>
                            <td>
                                <span class="sc-tag"
                                    :class="realisation.type === 'Professionnelle' ? 'sc-tag--bleu' : 'sc-tag--ambre'">
                                    {{ realisation.type }}
                                </span>
                            </td>
                            <td class="sc-code realisations__periode">
                                {{ realisation.date_debut }}<br />
                                <span class="sc-texte-2">→ {{ realisation.date_fin || 'en cours' }}</span>
                            </td>
                            <td class="sc-texte-2">{{ realisation.source || '—' }}</td>
                            <td>
                                <div class="realisations__actions">
                                    <RouterLink class="sc-btn sc-btn--discret sc-btn--petit"
                                        :to="{ name: 'voir-realisation', params: { id: realisation.id_situation } }"
                                        title="Voir les détails" aria-label="Voir les détails">
                                        <Icone nom="fleche" />
                                    </RouterLink>
                                    <RouterLink class="sc-btn sc-btn--discret sc-btn--petit"
                                        :to="{ name: 'modifier-realisation', params: { id: realisation.id_situation } }"
                                        title="Modifier" aria-label="Modifier">
                                        <Icone nom="crayon" />
                                    </RouterLink>
                                    <button type="button" class="sc-btn sc-btn--danger sc-btn--petit"
                                        :disabled="suppressionEnCours" title="Supprimer" aria-label="Supprimer"
                                        @click="supprimerRealisation(realisation)">
                                        <Icone nom="corbeille" />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* Mise en page propre à cette page */
.realisations__col-nom {
    min-width: 260px;
    max-width: 420px;
}

.realisations__nom {
    display: block;
    margin-bottom: 2px;
    color: var(--sc-encre);
    font-weight: 600;
    text-decoration: none;
}

.realisations__nom:hover {
    color: var(--sc-bleu);
    text-decoration: underline;
    text-underline-offset: 3px;
}

.realisations__periode {
    white-space: nowrap;
}

.realisations__col-actions {
    text-align: right;
}

.realisations__actions {
    display: flex;
    justify-content: flex-end;
    gap: 4px;
}

.realisations__actions .sc-btn {
    width: 32px;
    padding: 0;
}
</style>
