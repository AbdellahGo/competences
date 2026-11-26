const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json'
    }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Méthode non autorisée.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('Configuration Supabase manquante pour create-collaborateur.')
    return jsonResponse({ error: 'Le service de création est mal configuré.' }, 500)
  }

  const authorization = request.headers.get('Authorization')
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Connexion RH requise.' }, 401)
  }

  try {
    const callerResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: anonKey,
        Authorization: authorization
      }
    })

    if (!callerResponse.ok) {
      return jsonResponse({ error: 'Session invalide ou expirée.' }, 401)
    }

    const caller: unknown = await callerResponse.json()
    if (!isRecord(caller) || caller.role !== 'rh') {
      return jsonResponse({ error: 'Cette action est réservée aux RH.' }, 403)
    }

    let payload: unknown
    try {
      payload = await request.json()
    } catch {
      return jsonResponse({ error: 'Données invalides.' }, 400)
    }

    if (!isRecord(payload)) {
      return jsonResponse({ error: 'Données invalides.' }, 400)
    }

    const nom = typeof payload.nom === 'string' ? payload.nom.trim() : ''
    const prenom = typeof payload.prenom === 'string' ? payload.prenom.trim() : ''
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
    const password = typeof payload.password === 'string' ? payload.password : ''

    if (!nom || !prenom || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      return jsonResponse({
        error: 'Vérifie le nom, le prénom, l’adresse e-mail et le mot de passe (8 caractères minimum).'
      }, 400)
    }

    const createResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        role: 'collaborateur',
        user_metadata: { nom, prenom }
      })
    })

    const result: unknown = await createResponse.json()
    if (!createResponse.ok) {
      let errorMessage = 'Supabase n’a pas pu créer le compte.'
      if (isRecord(result)) {
        if (typeof result.message === 'string') {
          errorMessage = result.message
        } else if (typeof result.msg === 'string') {
          errorMessage = result.msg
        }
      }

      return jsonResponse({ error: errorMessage }, createResponse.status)
    }

    return jsonResponse({ message: 'Compte collaborateur créé.' }, 201)
  } catch (error) {
    console.error('Erreur pendant la création du compte collaborateur.')
    const message = error instanceof Error ? error.message : 'Erreur inconnue.'
    return jsonResponse({ error: `Erreur du service de création : ${message}` }, 500)
  }
})
