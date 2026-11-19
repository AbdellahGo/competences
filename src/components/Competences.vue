<script setup>

import { ref, reactive, onMounted, computed, watch } from 'vue'
import { createClient } from '@supabase/supabase-js'


// 1. Initialisation de Supabase
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = createClient(supabaseUrl, supabaseKey)


// 2. Initialisation des variables
const listeCompetences = ref([])
const listeCategories = ref([])

// 3. On utilise onMounted pour exécuter le code au chargement de la page
onMounted(async () => {
    // 4. Récupération des compétences
    const { data : compData, error : compError } = await supabase
        .from('competence')
        .select('*')
    if (!compError) listeCompetences.value = compData


    // 5. Récupération des catégories
    const { data: catData, error : catError } = await supabase
        .from('categorie')
        .select('*')
    if (!catError) listeCategories.value = catData
})

</script>

<template>

<table>
    <thead>
        <th></th>
    </thead>
    <tbody>

    </tbody>
</table>

</template>