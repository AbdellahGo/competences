import * as z from "zod"

export const newCollaborateurSchema = z.object({
  prenom: z.string().trim().min(2, "Le prénom doit contenir au moins 2 caractères"),
  nom: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  email: z.email("Adresse e-mail invalide"),
  motDePasse: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères")
})