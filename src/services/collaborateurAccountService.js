export async function finaliserRoleCollaborateur(roleClient, userUuid) {
  const { data, error } = await roleClient.rpc('finaliser_role_collaborateur', {
    p_user_uuid: userUuid
  })

  if (error) {
    return { status: 'pending', error }
  }

  const account = Array.isArray(data) ? data[0] : null
  if (
    account?.user_uuid !== userUuid ||
    account?.assigned_role !== 'collaborateur' ||
    !Object.prototype.hasOwnProperty.call(account, 'email_confirmed_at')
  ) {
    return {
      status: 'pending',
      error: new Error('Le serveur n’a pas confirmé le rôle Collaborateur.')
    }
  }

  return {
    status: 'complete',
    emailConfirmedAt: account.email_confirmed_at
  }
}

export async function creerCompteCollaborateur(
  authClient,
  roleClient,
  { email, motDePasse, nom, prenom },
  onAccountCreated
) {
  const { data, error } = await authClient.auth.signUp({
    email,
    password: motDePasse,
    options: {
      data: { nom, prenom }
    }
  })

  if (error) {
    if (error.code === 'user_already_exists') {
      return { status: 'existing' }
    }
    throw error
  }

  const user = data?.user
  if (!user?.id) {
    throw new Error('Supabase n’a pas renvoyé l’identifiant du compte créé.')
  }

  if (Array.isArray(user.identities) && user.identities.length === 0) {
    return { status: 'existing' }
  }

  onAccountCreated(user.id)
  return finaliserRoleCollaborateur(roleClient, user.id)
}
