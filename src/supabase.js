// Import de la fonction pour crée la connexion avec supa
import { createClient } from '@supabase/supabase-js'

// récupération des ID stock dans le .env
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Création et export de la co pour les autres fichier
export const supabase = createClient(supabaseUrl, supabaseAnonKey)