import { supabase } from '../lib/supabase'

/**
 * On récup les infos du user actuellement connecté via Supabase Auth
 */
export async function getUtilisateurConnecte() {
    const { data: { user }, error } = await supabase.auth.getUser()

    // Si supabase renvoie une erreur, on l'envoie au composant qui a appelé la fonction
    if (error) {
        throw error
    }
    if (!user) {
        throw new Error("Aucun utilisateur connecté.")
    }

    // Dans Supabase Auth, nom et prenom sont stockés dans user.user_metadata
    return {
        id: user.id,
        email: user.email,
        nom: user.user_metadata?.nom || '',
        prenom: user.user_metadata?.prenom || '',
        role: user.role || ''
    }
}

/**
 * met à jour les variables du profil du user connecté
 * @param {object} nouvellesDonnees - Objet contenant {nom, prenom, email, MDP}
 */
export async function updateProfilUtilisateur(nouvellesDonnees) {
    // On prépare les champs obligatoires à mettre à jour dans user_metadata
    const donneesAMettreAJour = {
        data: {
            nom: nouvellesDonnees.nom,
            prenom: nouvellesDonnees.prenom
        }
    }

    // Si l'email a été modifié, on l'ajoute à la mise à jour
    if (nouvellesDonnees.email && nouvellesDonnees.email.trim() !== '') {
        donneesAMettreAJour.email = nouvellesDonnees.email.trim()
    }

    // On ajoute le mdp uniquement si le user en tape un nouveau
    // (.trim() enlève les espaces inutiles au début et à la fin)
    if (nouvellesDonnees.MDP && nouvellesDonnees.MDP.trim() !== '') {
        donneesAMettreAJour.password = nouvellesDonnees.MDP
    }

    // Envoie de la requête UPDATE à supabase Auth
    const { data, error } = await supabase.auth.updateUser(donneesAMettreAJour)

    if (error) {
        throw error
    }

    return data.user
}