
<script setup>
import { ref, computed, onMounted } from 'vue'
import { supabase } from '@/lib/supabase'
import { competenceSchema } from '@/schemas/CompetenceSchemas'
import Icone from '@/components/Icone.vue'

// États de la page
const competences = ref([])
const categories = ref([])
const recherche = ref('')
const blocSelectionne = ref('')
const chargement = ref(true)
const erreurChargement = ref('')
const erreurAction = ref('')
const messageSucces = ref('')

// États du formulaire
const formulaireOuvert = ref(false)
const formulaire = ref({ id_competence: null })
const enregistrement = ref(false)
const erreurFormulaire = ref('')

// 1. Chargement des données
const chargerDonnees = async () => {
    chargement.value = true
    erreurChargement.value = ''

    try {
        const [resComp, resCat] = await Promise.all([
            supabase.from('competence')
                .select('id_competence, code, nom, id_categorie, attendue, date_modification')
                .order('code'),
            supabase.from('categorie')
                .select('id_categorie, code, nom, id_categorie1')
                .order('code')
        ])

        if (resComp.error || resCat.error) {
            throw resComp.error || resCat.error
        }

        competences.value = resComp.data
        categories.value = resCat.data

    } catch (error) {
        console.error(error.message)
        erreurChargement.value = 'Impossible de récupérer les compétences.'
    } finally {
        chargement.value = false
    }
}

onMounted(chargerDonnees)

// 2. Blocs et rattachement des compétences
const blocs = computed(() =>
    categories.value.filter(c => c.id_categorie1 === null)
)

// Une compétence est rattachée à une catégorie,
// elle-même éventuellement rattachée à un bloc
const trouverBloc = (idCategorie) => {
    const categorie = categories.value.find(
        c => c.id_categorie === idCategorie
    )

    if (!categorie) return null

    if (categorie.id_categorie1 === null) return categorie

    return categories.value.find(
        c => c.id_categorie === categorie.id_categorie1
    ) || null
}

// Compétences disponibles pour l'ajout
const competencesDisponibles = computed(() =>
    competences.value.filter(c => c.attendue === false)
)

// Regroupement des compétences disponibles par catégorie
const competencesParCategorie = computed(() => {
    const groupes = new Map()

    for (const categorie of categories.value) {
        const parent = categorie.id_categorie1 === null
            ? null
            : trouverBloc(categorie.id_categorie)

        const prefixe = parent ? `${parent.code} / ` : ''

        groupes.set(categorie.id_categorie, {
            id: categorie.id_categorie,
            libelle: `${prefixe}${categorie.code} - ${categorie.nom}`,
            competences: []
        })
    }

    const sansCategorie = {
        id: 'inconnue',
        libelle: 'Catégorie inconnue',
        competences: []
    }

    for (const comp of competencesDisponibles.value) {
        const groupe = groupes.get(comp.id_categorie) ?? sansCategorie
        groupe.competences.push(comp)
    }

    return [...groupes.values(), sansCategorie]
        .filter(groupe => groupe.competences.length)
})

// 3. Compétences attendues
const competencesAttendues = computed(() => {
    return competences.value
        .filter(c => c.attendue)
        .map(c => ({
            ...c,
            bloc: trouverBloc(c.id_categorie)
        }))
})

// 4. Recherche et filtre par bloc
const competencesAffichees = computed(() => {
    const texte = recherche.value.trim().toLowerCase()

    return competencesAttendues.value.filter(c => {
        const correspondTexte = !texte ||
            (c.nom || '').toLowerCase().includes(texte) ||
            (c.code || '').toLowerCase().includes(texte)

        const correspondBloc = !blocSelectionne.value ||
            c.bloc?.id_categorie === blocSelectionne.value

        return correspondTexte && correspondBloc
    })
})

// 5. Cartes statistiques
const modificationsDuMois = computed(() => {
    const debutMois = new Date()

    debutMois.setDate(1)
    debutMois.setHours(0, 0, 0, 0)

    // Les compétences retirées comptent aussi
    return competences.value.filter(c =>
        c.date_modification &&
        new Date(c.date_modification) >= debutMois
    ).length
})

const statistiques = computed(() => [
    {
        titre: 'Compétences attendues',
        icone: 'cible',
        valeur: competencesAttendues.value.length,
        pied: 'Total du référentiel'
    },
    {
        titre: 'Blocs de compétences',
        icone: 'calques',
        valeur: blocs.value.length,
        pied: 'Catégories organisées'
    },
    {
        titre: 'Dernières modifications',
        icone: 'horloge',
        valeur: modificationsDuMois.value,
        pied: 'Ce mois-ci'
    }
])

// 6. Ajout et retrait des compétences attendues
const ouvrirAjout = () => {
    formulaire.value = { id_competence: null }
    erreurFormulaire.value = ''
    erreurAction.value = ''
    messageSucces.value = ''
    formulaireOuvert.value = true
}

const fermerFormulaire = () => {
    formulaireOuvert.value = false
}

// Modification du statut d'une compétence existante
const changerStatut = async (comp, attendue) => {
    if (
        enregistrement.value ||
        chargement.value ||
        erreurChargement.value
    ) return

    enregistrement.value = true
    erreurAction.value = ''
    erreurFormulaire.value = ''
    messageSucces.value = ''

    const erreur = attendue
        ? erreurFormulaire
        : erreurAction

    try {
        // Vérifier également l'état précédent
        // pour éviter deux mises à jour concurrentes.
        const { data, error } = await supabase
            .from('competence')
            .update({ attendue })
            .eq('id_competence', comp.id_competence)
            .eq('attendue', !attendue)
            .select('id_competence')

        if (error) throw error

        if (
            data?.length !== 1 ||
            data[0].id_competence !== comp.id_competence
        ) {
            erreur.value = 'Action non confirmée. Le statut a pu changer ou vos droits sont insuffisants.'

            formulaire.value.id_competence = null

            await chargerDonnees()
            return
        }

        if (attendue) fermerFormulaire()

        messageSucces.value = attendue
            ? `« ${comp.nom} » a été ajoutée aux compétences attendues.`
            : `« ${comp.nom} » a été retirée des compétences attendues.`

        await chargerDonnees()

    } catch (error) {
        console.error(error.message)

        erreur.value = attendue
            ? "L'ajout a échoué. Veuillez réessayer."
            : 'Le retrait a échoué. Veuillez réessayer.'

    } finally {
        enregistrement.value = false
    }
}

// Ajouter une compétence attendue
const enregistrer = async () => {
    const validation = competenceSchema.safeParse(formulaire.value)

    if (!validation.success) {
        erreurFormulaire.value = validation.error.issues[0].message
        return
    }

    const comp = competencesDisponibles.value.find(
        c => c.id_competence === validation.data.id_competence
    )

    if (!comp) {
        erreurFormulaire.value = 'Cette compétence est indisponible. Choisissez une autre compétence.'
        return
    }

    await changerStatut(comp, true)
}

// Retirer une compétence attendue
const retirer = async (comp) => {
    if (enregistrement.value || chargement.value) return

    const ok = confirm(
        `Retirer « ${comp.nom} » des compétences attendues ?\nLes réalisations qui l'utilisent sont conservées.`
    )

    if (ok) await changerStatut(comp, false)
}
</script>

<template>
    <div>

        <!-- En-tête -->
        <div class="sc-entete-page">
            <div>
                <h1 class="sc-h1">
                    Gestion des compétences attendues
                </h1>

                <p class="sc-texte-2">
                    Définissez et mettez à jour les compétences
                    attendues par l'organisation.
                </p>
            </div>

            <button
                type="button"
                class="sc-btn sc-btn--principal"
                @click="ouvrirAjout"
                :disabled="
                    chargement ||
                    !!erreurChargement ||
                    enregistrement ||
                    formulaireOuvert
                "
            >
                <Icone nom="plus" />
                Ajouter une compétence
            </button>
        </div>

        <div class="sc-pile sc-pile--large">

            <!-- Cartes statistiques -->
            <div class="sc-grille">

                <article
                    v-for="stat in statistiques"
                    :key="stat.titre"
                    class="sc-stat"
                >
                    <div class="sc-stat__haut">
                        {{ stat.titre }}

                        <span class="sc-stat__icone">
                            <Icone :nom="stat.icone" />
                        </span>
                    </div>

                    <div class="sc-stat__chiffre">
                        {{ chargement ? '...' : stat.valeur }}
                    </div>

                    <div class="sc-stat__pied">
                        {{ stat.pied }}
                    </div>
                </article>

            </div>

            <!-- Formulaire d'ajout -->
            <section
                v-if="formulaireOuvert && !chargement && !erreurChargement"
                class="sc-carte"
            >
                <div class="sc-carte__entete">
                    <h2 class="sc-h3">
                        Ajouter une compétence attendue
                    </h2>
                </div>

                <form
                    class="sc-pile"
                    @submit.prevent="enregistrer"
                >

                    <!-- Sélection d'une compétence existante -->
                    <label
                        v-if="competencesDisponibles.length"
                        class="sc-champ"
                    >
                        <span class="sc-label">
                            Compétence
                        </span>

                        <select
                            v-model="formulaire.id_competence"
                            class="sc-input"
                            :disabled="enregistrement"
                            @change="erreurFormulaire = ''"
                        >
                            <option :value="null" disabled>
                                Choisir une compétence
                            </option>

                            <optgroup
                                v-for="groupe in competencesParCategorie"
                                :key="groupe.id"
                                :label="groupe.libelle"
                            >
                                <option
                                    v-for="comp in groupe.competences"
                                    :key="comp.id_competence"
                                    :value="comp.id_competence"
                                >
                                    {{ comp.code }} - {{ comp.nom }}
                                </option>
                            </optgroup>
                        </select>
                    </label>

                    <!-- Aucune compétence disponible -->
                    <p
                        v-else
                        class="sc-vide"
                        role="status"
                    >
                        {{
                            competences.length
                                ? 'Toutes les compétences du référentiel sont déjà attendues.'
                                : "Aucune compétence n'est disponible dans le référentiel."
                        }}
                    </p>

                    <!-- Erreur du formulaire -->
                    <div
                        v-if="erreurFormulaire"
                        class="sc-alerte sc-alerte--erreur"
                        role="alert"
                    >
                        <Icone nom="erreur" />

                        <div>
                            {{ erreurFormulaire }}
                        </div>
                    </div>

                    <!-- Boutons du formulaire -->
                    <div class="actions">

                        <button
                            v-if="competencesDisponibles.length"
                            type="submit"
                            class="sc-btn sc-btn--principal"
                            :disabled="enregistrement"
                        >
                            <span
                                v-if="enregistrement"
                                class="sc-chargement"
                            ></span>

                            Enregistrer
                        </button>

                        <button
                            type="button"
                            class="sc-btn sc-btn--discret"
                            @click="fermerFormulaire"
                            :disabled="enregistrement"
                        >
                            Annuler
                        </button>

                    </div>

                </form>
            </section>

            <!-- Liste des compétences attendues -->
            <section class="sc-carte">

                <!-- Message de succès -->
                <div
                    v-if="messageSucces"
                    class="sc-alerte sc-alerte--succes"
                    role="status"
                >
                    <Icone nom="valide" />

                    <div>
                        {{ messageSucces }}
                    </div>
                </div>

                <!-- Erreur d'action -->
                <div
                    v-if="erreurAction"
                    class="sc-alerte sc-alerte--erreur"
                    role="alert"
                >
                    <Icone nom="erreur" />

                    <div>
                        {{ erreurAction }}
                    </div>
                </div>

                <!-- Recherche et filtre -->
                <div class="barre-outils">

                    <div class="sc-input-icone">
                        <Icone nom="recherche" />

                        <input
                            v-model="recherche"
                            type="search"
                            class="sc-input"
                            placeholder="Rechercher une compétence attendue..."
                        />
                    </div>

                    <select
                        v-model="blocSelectionne"
                        class="sc-input filtre-bloc"
                    >
                        <option value="">
                            Tous les blocs
                        </option>

                        <option
                            v-for="bloc in blocs"
                            :key="bloc.id_categorie"
                            :value="bloc.id_categorie"
                        >
                            {{ bloc.code }} - {{ bloc.nom }}
                        </option>
                    </select>

                </div>

                <!-- Erreur de chargement -->
                <div
                    v-if="erreurChargement"
                    class="sc-alerte sc-alerte--erreur"
                    role="alert"
                >
                    <Icone nom="erreur" />

                    <div>
                        {{ erreurChargement }}
                    </div>

                    <button
                        type="button"
                        class="sc-btn sc-btn--discret"
                        @click="chargerDonnees"
                    >
                        Réessayer
                    </button>
                </div>

                <!-- Chargement -->
                <p
                    v-else-if="chargement"
                    class="sc-texte-2"
                >
                    Chargement des compétences...
                </p>

                <!-- Liste vide -->
                <div
                    v-else-if="competencesAffichees.length === 0"
                    class="sc-vide"
                >
                    <Icone nom="cible" taille="grande" />

                    <p class="sc-vide__titre">
                        Aucune compétence attendue
                    </p>

                    <p class="sc-texte-2">
                        {{
                            recherche || blocSelectionne
                                ? 'Aucun résultat pour cette recherche.'
                                : 'Ajoutez une première compétence pour commencer.'
                        }}
                    </p>
                </div>

                <!-- Tableau des compétences attendues -->
                <div v-else class="sc-tableau-cadre">

                    <table class="sc-tableau">

                        <thead>
                            <tr>
                                <th>Compétence attendue</th>
                                <th>Bloc</th>
                                <th>Statut</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            <tr
                                v-for="comp in competencesAffichees"
                                :key="comp.id_competence"
                            >
                                <td>
                                    <strong>{{ comp.code }}</strong>
                                    {{ comp.nom }}
                                </td>

                                <td>
                                    <span
                                        v-if="comp.bloc"
                                        class="sc-tag sc-tag--bleu"
                                    >
                                        {{ comp.bloc.code }}
                                    </span>
                                </td>

                                <td>
                                    <span class="sc-tag sc-tag--vert">
                                        Attendue
                                    </span>
                                </td>

                                <td>
                                    <div class="actions">

                                        <button
                                            type="button"
                                            class="sc-btn sc-btn--petit sc-btn--contour"
                                            title="Retirer"
                                            :disabled="enregistrement"
                                            @click="retirer(comp)"
                                        >
                                            <Icone nom="corbeille" />
                                        </button>

                                    </div>
                                </td>
                            </tr>

                        </tbody>
                    </table>

                </div>

            </section>

        </div>

    </div>
</template>

<style scoped>
.barre-outils {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--sc-3);
    margin-bottom: var(--sc-4);
}

.barre-outils .sc-input-icone {
    flex: 1 1 280px;
    max-width: 420px;
}

.filtre-bloc {
    width: auto;
}

.actions {
    display: flex;
    gap: var(--sc-2);
}

.sc-carte > .sc-alerte {
    margin-bottom: var(--sc-4);
}
</style>
