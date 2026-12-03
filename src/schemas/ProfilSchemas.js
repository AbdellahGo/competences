import * as z from "zod"

export const profilSchema = z.object({
  prenom: z.string().trim().min(2, "Le prénom doit contenir au moins 2 caractères"),
  nom: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères"),
  email: z.email("Adresse e-mail invalide"),
  MDP: z
    .string()
    .refine((val) => val === "" || val.length >= 8, {
      message: "Le nouveau mot de passe doit contenir au moins 8 caractères"
    })
})