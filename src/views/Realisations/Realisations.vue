<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { supabase } from '../../lib/supabase'
import Icone from '@/components/Icone.vue'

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

    try {
        // Charge les dépendances uniquement si l'utilisateur demande l'export PDF.
        const [{ jsPDF }, { default: autoTable }] = await Promise.all([
            import('jspdf'),
            import('jspdf-autotable')
        ])

        const documentPdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        })
        const largeurPage = documentPdf.internal.pageSize.getWidth()
        const hauteurPage = documentPdf.internal.pageSize.getHeight()

        // Page de couverture avec un résumé de l'export.
        documentPdf.setFillColor(22, 42, 63)
        documentPdf.rect(0, 0, largeurPage, 52, 'F')
        documentPdf.setTextColor(255, 255, 255)
        documentPdf.setFont('helvetica', 'bold')
        documentPdf.setFontSize(25)
        documentPdf.text('PORTFOLIO', 16, 23)
        documentPdf.setFontSize(15)
        documentPdf.setFont('helvetica', 'normal')
        documentPdf.text('Réalisations et compétences', 16, 34)
        documentPdf.setFontSize(9)
        documentPdf.text('Document généré le ' + new Date().toLocaleDateString('fr-FR'), 16, 43)

        const dessinerIndicateur = (x, titre, valeur) => {
            documentPdf.setFillColor(242, 246, 249)
            documentPdf.roundedRect(x, 68, 78, 34, 3, 3, 'F')
            documentPdf.setTextColor(80, 98, 116)
            documentPdf.setFont('helvetica', 'normal')
            documentPdf.setFontSize(9)
            documentPdf.text(titre, x + 7, 81)
            documentPdf.setTextColor(22, 42, 63)
            documentPdf.setFont('helvetica', 'bold')
            documentPdf.setFontSize(19)
            documentPdf.text(String(valeur), x + 7, 95)
        }

        dessinerIndicateur(16, 'Réalisations', data.realisations.length)
        dessinerIndicateur(101, 'Compétences du référentiel', data.competences.length)
        dessinerIndicateur(186, 'Catégories', data.categories.length)

        documentPdf.setTextColor(63, 78, 92)
        documentPdf.setFont('helvetica', 'normal')
        documentPdf.setFontSize(11)
        documentPdf.text(
            'Les tableaux suivants relient chaque réalisation aux compétences mobilisées.',
            16,
            122
        )
        documentPdf.setFontSize(9)
        documentPdf.setTextColor(105, 118, 130)
        documentPdf.text(
            'Les compétences sont regroupées par catégorie. Un X indique une compétence associée.',
            16,
            130
        )

        // Regroupe les compétences par catégorie pour garder des tableaux lisibles.
        const groupesCompetences = []

        data.competences.forEach((competence) => {
            let categorieCompetence = null

            if (competence.id_categorie !== null && competence.id_categorie !== undefined) {
                categorieCompetence = data.categories.find(
                    (categorie) => String(categorie.id) === String(competence.id_categorie)
                )
            }

            let groupe = groupesCompetences.find((item) => {
                if (!categorieCompetence && !item.categorie) {
                    return true
                }

                if (categorieCompetence && item.categorie) {
                    return String(item.categorie.id) === String(categorieCompetence.id)
                }

                return false
            })

            if (!groupe) {
                groupe = {
                    categorie: categorieCompetence,
                    competences: []
                }
                groupesCompetences.push(groupe)
            }

            groupe.competences.push(competence)
        })

        if (groupesCompetences.length === 0) {
            documentPdf.addPage()
            documentPdf.setTextColor(22, 42, 63)
            documentPdf.setFont('helvetica', 'bold')
            documentPdf.setFontSize(16)
            documentPdf.text('Référentiel de compétences', 14, 20)
            documentPdf.setFont('helvetica', 'normal')
            documentPdf.setFontSize(10)
            documentPdf.text('Aucune compétence n’est disponible dans le référentiel.', 14, 32)
        }

        groupesCompetences.forEach((groupe) => {
            documentPdf.addPage()

            let titreCategorie = 'Compétences sans catégorie'
            let titreBloc = ''

            if (groupe.categorie) {
                titreCategorie = groupe.categorie.code + ' - ' + groupe.categorie.nom

                if (groupe.categorie.categorie_parent) {
                    titreBloc =
                        groupe.categorie.categorie_parent.code +
                        ' - ' +
                        groupe.categorie.categorie_parent.nom
                }
            }

            // Chaque compétence devient une colonne; les pages horizontales répètent les informations de réalisation.
            const colonnes = [
                { header: 'Réalisation / description', dataKey: 'realisation' },
                { header: 'Période', dataKey: 'periode' },
                { header: 'Type / source', dataKey: 'contexte' }
            ]
            const stylesColonnes = {
                realisation: { cellWidth: 55 },
                periode: { cellWidth: 28 },
                contexte: { cellWidth: 35 }
            }

            groupe.competences.forEach((competence, indexCompetence) => {
                const cleColonne = 'competence_' + indexCompetence
                let titreCompetence = competence.nom

                if (competence.code) {
                    titreCompetence = competence.code + ' - ' + competence.nom
                }

                colonnes.push({
                    header: titreCompetence,
                    dataKey: cleColonne
                })
                stylesColonnes[cleColonne] = { cellWidth: 23 }
            })

            const lignes = data.realisations.map((realisation) => {
                let periode = formaterDate(realisation.date_debut)

                if (realisation.date_fin) {
                    periode += ' - ' + formaterDate(realisation.date_fin)
                } else {
                    periode += ' - En cours'
                }

                let idsCompetences = []
                if (Array.isArray(realisation.competence_ids)) {
                    idsCompetences = realisation.competence_ids.map((id) => String(id))
                }

                let description = realisation.nom
                if (realisation.description) {
                    description += '\n' + realisation.description
                }

                let contexte = ''
                if (realisation.type) {
                    contexte = realisation.type
                }
                if (realisation.source) {
                    if (contexte) {
                        contexte += '\n'
                    }
                    contexte += realisation.source
                }

                const ligne = {
                    realisation: description,
                    periode: periode,
                    contexte: contexte
                }

                groupe.competences.forEach((competence, indexCompetence) => {
                    const cleColonne = 'competence_' + indexCompetence

                    if (idsCompetences.includes(String(competence.id))) {
                        ligne[cleColonne] = 'X'
                    } else {
                        ligne[cleColonne] = ''
                    }
                })

                return ligne
            })

            if (lignes.length === 0) {
                const ligneVide = {
                    realisation: 'Aucune réalisation enregistrée',
                    periode: '',
                    contexte: ''
                }

                groupe.competences.forEach((competence, indexCompetence) => {
                    ligneVide['competence_' + indexCompetence] = ''
                })

                lignes.push(ligneVide)
            }

            autoTable(documentPdf, {
                columns: colonnes,
                body: lignes,
                startY: 31,
                margin: { top: 31, right: 10, bottom: 16, left: 10 },
                theme: 'grid',
                styles: {
                    font: 'helvetica',
                    fontSize: 7,
                    cellPadding: 2,
                    overflow: 'linebreak',
                    valign: 'middle',
                    lineColor: [220, 228, 234],
                    lineWidth: 0.1
                },
                headStyles: {
                    fillColor: [22, 42, 63],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold'
                },
                alternateRowStyles: {
                    fillColor: [244, 248, 250]
                },
                columnStyles: stylesColonnes,
                horizontalPageBreak: true,
                horizontalPageBreakRepeat: ['realisation', 'periode', 'contexte'],
                horizontalPageBreakBehaviour: 'immediately',
                didParseCell: (donneesCellule) => {
                    if (donneesCellule.section === 'body' && donneesCellule.cell.raw === 'X') {
                        donneesCellule.cell.styles.fillColor = [220, 242, 236]
                        donneesCellule.cell.styles.textColor = [13, 105, 83]
                        donneesCellule.cell.styles.fontStyle = 'bold'
                        donneesCellule.cell.styles.halign = 'center'
                    }
                },
                didDrawPage: () => {
                    documentPdf.setFillColor(22, 42, 63)
                    documentPdf.rect(0, 0, largeurPage, 24, 'F')
                    documentPdf.setTextColor(255, 255, 255)
                    documentPdf.setFont('helvetica', 'normal')
                    documentPdf.setFontSize(8)

                    if (titreBloc) {
                        documentPdf.text(titreBloc, 10, 9)
                    } else {
                        documentPdf.text('Portfolio de compétences', 10, 9)
                    }

                    documentPdf.setFont('helvetica', 'bold')
                    documentPdf.setFontSize(12)
                    documentPdf.text(titreCategorie, 10, 18)
                }
            })
        })

        // Ajoute une pagination commune une fois toutes les pages créées.
        const nombrePages = documentPdf.getNumberOfPages()

        for (let numeroPage = 1; numeroPage <= nombrePages; numeroPage += 1) {
            documentPdf.setPage(numeroPage)
            documentPdf.setDrawColor(220, 228, 234)
            documentPdf.line(10, hauteurPage - 11, largeurPage - 10, hauteurPage - 11)
            documentPdf.setTextColor(105, 118, 130)
            documentPdf.setFont('helvetica', 'normal')
            documentPdf.setFontSize(8)
            documentPdf.text('Portfolio de compétences', 10, hauteurPage - 6)
            documentPdf.text(
                'Page ' + numeroPage + ' / ' + nombrePages,
                largeurPage - 10,
                hauteurPage - 6,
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
