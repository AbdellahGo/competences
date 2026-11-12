import * as z from "zod"

export const loginschema = z.object({
    email: z.email("Email invalide"),
    password: z.string().min(8, "Le mot de pass doit contenir au moins 8 caractères")
})