import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'

const accessDenied = (error) =>
  error.code === '42501' ||
  error.code === 'PGRST301' ||
  error.status === 401 ||
  error.status === 403

const expectDeniedOrEmpty = (result, label) => {
  if (result.error) {
    assert.ok(accessDenied(result.error), `${label}: unexpected error ${result.error.code}`)
    return
  }

  assert.ok(
    result.data === null || (Array.isArray(result.data) && result.data.length === 0),
    `${label}: unexpected data was returned`
  )
}

const expectRpcDenied = (result, label) => {
  assert.ok(result.error, `${label}: RPC unexpectedly executed`)
  assert.ok(accessDenied(result.error), `${label}: unexpected error ${result.error.code}`)
}

const toSearchableString = (value) => JSON.stringify(value)

test('Supabase: scopes invités, collaborateurs, RH et export du portfolio', async (t) => {
  const {
    SUPABASE_TEST_URL,
    SUPABASE_TEST_ANON_KEY,
    SUPABASE_TEST_SERVICE_ROLE_KEY,
    SUPABASE_TEST_RH_EMAIL,
    SUPABASE_TEST_RH_PASSWORD
  } = process.env

  for (const [name, value] of Object.entries({
    SUPABASE_TEST_URL,
    SUPABASE_TEST_ANON_KEY,
    SUPABASE_TEST_SERVICE_ROLE_KEY,
    SUPABASE_TEST_RH_EMAIL,
    SUPABASE_TEST_RH_PASSWORD
  })) {
    assert.ok(value, `Missing required environment variable ${name}`)
  }

  const testUrl = new URL(SUPABASE_TEST_URL)
  assert.ok(
    ['localhost', '127.0.0.1', '[::1]'].includes(testUrl.hostname),
    'Integration tests only run against a local Supabase instance'
  )

  const authOptions = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
  const admin = createClient(SUPABASE_TEST_URL, SUPABASE_TEST_SERVICE_ROLE_KEY, authOptions)
  const rh = createClient(SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, authOptions)
  const guest = createClient(SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, authOptions)
  const createdUsers = []
  const createdSituationIds = []

  t.after(async () => {
    const cleanupErrors = []
    if (createdSituationIds.length) {
      const { error } = await admin
        .from('situation')
        .delete()
        .in('id_situation', createdSituationIds)
      if (error) cleanupErrors.push(error)
    }

    for (const userId of createdUsers) {
      const { error } = await admin.auth.admin.deleteUser(userId)
      if (error) cleanupErrors.push(error)
    }

    assert.equal(
      cleanupErrors.length,
      0,
      `Test cleanup failed: ${cleanupErrors.map((error) => error.message).join('; ')}`
    )
  })

  const signInResult = await rh.auth.signInWithPassword({
    email: SUPABASE_TEST_RH_EMAIL,
    password: SUPABASE_TEST_RH_PASSWORD
  })
  assert.ifError(signInResult.error)
  assert.equal(signInResult.data.user?.role, 'rh', 'The fixture account must have the rh role')

  const createCollaborator = async () => {
    const email = `supabase-test-${randomUUID()}@example.invalid`
    const password = `${randomUUID()}aA1!`
    const signup = createClient(SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, authOptions)
    const { data, error } = await signup.auth.signUp({
      email,
      password,
      options: { data: { nom: 'Test', prenom: 'Integration' } }
    })
    assert.ifError(error)
    assert.ok(data.user?.id, 'Sign-up must return the synthetic user id')
    createdUsers.push(data.user.id)

    const { data: roleData, error: roleError } = await rh.rpc('finaliser_role_collaborateur', {
      p_user_uuid: data.user.id
    })
    assert.ifError(roleError)
    assert.equal(roleData?.[0]?.user_uuid, data.user.id)
    assert.equal(roleData?.[0]?.assigned_role, 'collaborateur')
    assert.ok(Object.hasOwn(roleData[0], 'email_confirmed_at'))

    const retry = await rh.rpc('finaliser_role_collaborateur', {
      p_user_uuid: data.user.id
    })
    assert.ifError(retry.error)
    assert.equal(retry.data?.[0]?.user_uuid, data.user.id)
    assert.equal(retry.data?.[0]?.assigned_role, 'collaborateur')

    const collaborator = createClient(SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, authOptions)
    const session = await collaborator.auth.signInWithPassword({ email, password })
    assert.ifError(session.error)
    assert.equal(session.data.user?.role, 'collaborateur')
    return { client: collaborator, id: data.user.id, email, password }
  }

  const collaboratorA = await createCollaborator()
  const duplicateSignupClient = createClient(
    SUPABASE_TEST_URL,
    SUPABASE_TEST_ANON_KEY,
    authOptions
  )
  const duplicateSignup = await duplicateSignupClient.auth.signUp({
    email: collaboratorA.email,
    password: collaboratorA.password
  })
  if (duplicateSignup.error) {
    assert.equal(duplicateSignup.error.code, 'user_already_exists')
  } else {
    assert.deepEqual(duplicateSignup.data.user?.identities, [])
  }
  const { data: listedUsers, error: listUsersError } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000
  })
  assert.ifError(listUsersError)
  assert.equal(
    listedUsers.users.filter((user) => user.email === collaboratorA.email).length,
    1,
    'Retrying sign-up for an existing address must not create another account'
  )

  const collaboratorB = await createCollaborator()
  const rhSessionAfterCreation = await rh.auth.getUser()
  assert.ifError(rhSessionAfterCreation.error)
  assert.equal(rhSessionAfterCreation.data.user?.role, 'rh')
  const markerA = `integration-a-${randomUUID()}`
  const markerB = `integration-b-${randomUUID()}`

  const createSituation = async (client, id, marker) => {
    const { data, error } = await client
      .from('situation')
      .insert({
        nom: marker,
        description: `Synthetic integration fixture ${marker}`,
        date_debut: '2026-01-01',
        date_fin: null,
        type: 'Professionnelle',
        source: 'integration-test',
        id_utilisateur: id
      })
      .select('id_situation')
      .single()
    assert.ifError(error)
    assert.ok(data?.id_situation, 'The collaborator must be able to create a realization')
    createdSituationIds.push(data.id_situation)
    return data.id_situation
  }

  const situationA = await createSituation(collaboratorA.client, collaboratorA.id, markerA)
  const situationB = await createSituation(collaboratorB.client, collaboratorB.id, markerB)

  const guestRead = await guest
    .from('situation')
    .select('id_situation')
    .eq('id_situation', situationA)
  expectDeniedOrEmpty(guestRead, 'guest read')

  const guestRhRpc = await guest.rpc('get_collaborators')
  expectRpcDenied(guestRhRpc, 'guest RPC get_collaborators')

  const ownRead = await collaboratorA.client
    .from('situation')
    .select('id_situation, nom')
    .eq('id_situation', situationA)
    .single()
  assert.ifError(ownRead.error)
  assert.equal(ownRead.data.nom, markerA)

  const ownUpdate = await collaboratorA.client
    .from('situation')
    .update({ description: `Updated ${markerA}` })
    .eq('id_situation', situationA)
    .select('id_situation')
    .single()
  assert.ifError(ownUpdate.error)
  assert.equal(ownUpdate.data.id_situation, situationA)

  const otherRead = await collaboratorA.client
    .from('situation')
    .select('id_situation')
    .eq('id_situation', situationB)
  expectDeniedOrEmpty(otherRead, 'cross-collaborator read')

  const otherUpdate = await collaboratorA.client
    .from('situation')
    .update({ description: `Unauthorized ${markerB}` })
    .eq('id_situation', situationB)
    .select('id_situation')
  expectDeniedOrEmpty(otherUpdate, 'cross-collaborator update')

  const unchangedOtherSituation = await collaboratorB.client
    .from('situation')
    .select('description')
    .eq('id_situation', situationB)
    .single()
  assert.ifError(unchangedOtherSituation.error)
  assert.equal(
    unchangedOtherSituation.data.description,
    `Synthetic integration fixture ${markerB}`
  )

  const rhRpcCases = [
    ['get_collaborators_count', undefined],
    ['get_competences_stats', undefined],
    ['get_active_collaborators', undefined],
    ['get_collaborators', undefined],
    ['get_collaborator_profile', { p_user_id: collaboratorA.id }],
    ['get_collaborator_realizations', { p_user_id: collaboratorA.id }],
    ['get_collaborator_competences', { p_user_id: collaboratorA.id }],
    ['get_collaborateurs_competences', undefined],
    ['get_skills_summary', undefined]
  ]

  for (const [functionName, args] of rhRpcCases) {
    const result = args
      ? await collaboratorA.client.rpc(functionName, args)
      : await collaboratorA.client.rpc(functionName)
    expectRpcDenied(result, `collaborator RPC ${functionName}`)

    const allowed = args
      ? await rh.rpc(functionName, args)
      : await rh.rpc(functionName)
    assert.ifError(allowed.error)
  }

  const rhRealizations = await rh.rpc('get_collaborator_realizations', {
    p_user_id: collaboratorA.id
  })
  assert.ifError(rhRealizations.error)
  const serializedRhRealizations = toSearchableString(rhRealizations.data)
  assert.ok(serializedRhRealizations.includes(markerA))
  assert.ok(!serializedRhRealizations.includes(markerB))

  const forbiddenRoleAssignment = await collaboratorA.client.rpc(
    'finaliser_role_collaborateur',
    { p_user_uuid: collaboratorB.id }
  )
  assert.ok(
    forbiddenRoleAssignment.error && accessDenied(forbiddenRoleAssignment.error),
    'A collaborator must not assign roles'
  )
  const forbiddenLegacyAssignment = await collaboratorA.client.rpc(
    'definir_role_collaborateur',
    { user_uuid: collaboratorB.id }
  )
  expectRpcDenied(forbiddenLegacyAssignment, 'legacy role assignment RPC')

  const exportResult = await collaboratorA.client.rpc('export_portfolio')
  assert.ifError(exportResult.error)
  assert.ok(Array.isArray(exportResult.data?.categories), 'PDF export must include categories')
  assert.ok(Array.isArray(exportResult.data?.competences), 'PDF export must include skills')
  assert.ok(Array.isArray(exportResult.data?.realisations), 'PDF export must include realizations')

  const serializedExport = toSearchableString(exportResult.data)
  assert.ok(serializedExport.includes(markerA), 'The export must contain the current user fixture')
  assert.ok(!serializedExport.includes(markerB), 'The export must not contain another user fixture')

  const guestExport = await guest.rpc('export_portfolio')
  expectRpcDenied(guestExport, 'guest RPC export_portfolio')

  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  const ownRealization = exportResult.data.realisations.find((realisation) =>
    toSearchableString(realisation).includes(markerA)
  )
  assert.ok(ownRealization, 'PDF export must include the current user realization')
  pdf.text(ownRealization.nom || markerA, 10, 10)
  const pdfOutput = pdf.output()
  assert.ok(pdfOutput.includes(markerA), 'The generated PDF must contain its synthetic data')
  const pdfBytes = new TextEncoder().encode(pdfOutput)
  assert.equal(new TextDecoder().decode(pdfBytes.slice(0, 5)), '%PDF-')
})
