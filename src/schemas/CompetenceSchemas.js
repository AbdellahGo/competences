import * as z from "zod"

export const competenceSchema = z.object({
  id_competence: z.int({ error: "Veuillez sélectionner une compétence disponible." })
})
