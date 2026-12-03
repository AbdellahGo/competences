import * as z from "zod"

export const realisationSchema = z
  .object({
    type: z.enum(["Professionnelle", "Personnelle"], {
      error: "Veuillez choisir le type de réalisation (Professionnelle ou Personnelle)"
    }),
    nom: z.string().trim().min(3, "Le nom doit contenir au moins 3 caractères"),
    description: z.string().trim().min(10, "La description doit contenir au moins 10 caractères"),
    date_debut: z.string().min(1, "La date de début est obligatoire"),
    date_fin: z.string().optional().default(""),
    source: z.string().trim().optional().default(""),
    competencesSelect: z
      .array(z.union([z.number(), z.string()]))
      .min(1, "Veuillez sélectionner au moins une compétence")
  })
  .refine(
    (data) => !data.date_fin || data.date_fin >= data.date_debut,
    {
      message: "La date de fin doit être postérieure ou égale à la date de début",
      path: ["date_fin"]
    }
  )