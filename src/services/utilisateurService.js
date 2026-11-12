import { supabase } from '../supabase'

/**
 * On récup les infos d'un user précis grâce à l'id
 * @param {number} idUtilisateur - ID entier du user
 */
export async function getUtilisateurById(idUtilisateur) {
    const { data, error } = await supabase
        .from('Utilisateur') // Nom exact de ta table
        .select('id_utilisateur, nom, prenom, authentification, role') // colonnes à récup (Sauf MDP par sécu)
        .eq('id_utilisateur', idUtilisateur) // condition : Where id_utilisateur = idUtilisateur
        .single() // Indique qu'on attend un seul résultat (un objet) et pas une liste

    // Si supabase renvoie une erreur, on l'envoie au composant qui a appelé la fonction
    if (error) {
        throw error
    }
    return data
}

/**
 * met à jour les variables du profil du user
 * @param {number} idUtilisateur - ID entier du user à modif
 * @param {object} nouvellesDonnees - Objet contenant {nom, prenom, authentification, MDP}
 */
export async function updateProfilUtilisateur(idUtilisateur, nouvellesDonnees) {
    // On prépare les champs obligatoires à mettre à jour
    const donneesAMettreAJour = {
        nom: nouvellesDonnees.nom,
        prenom: nouvellesDonnees.prenom,
        authentification: nouvellesDonnees.authentification
    }

    // On ajoute le mdp uniquement si le user en tape un nouveau
    // (.trim() enlève les espaces inutiles au début et à la fin)
    if (nouvellesDonnees.MDP && nouvellesDonnees.MDP.trim() !== '') {
        donneesAMettreAJour.MDP = nouvellesDonnees.MDP
    }

    // Envoie de la requête UPDATE à supabase
    const { data, error } = await supabase
        .from('Utilisateur')
        .update(donneesAMettreAJour) // nouvelle data
        .eq('id_utilisateur', idUtilisateur) // Condition : Where id_utilisateur = idUtilisateur
        .select() // demande à supabase de renvoyer la ligne modifiée
        .single()

    if (error) {
        throw error
    }

    return data
}