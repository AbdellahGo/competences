const cookieStorage = {
  getItem(key) {
    const cookies = document.cookie.split('; ')

    const cookie = cookies.find(row =>
      row.startsWith(`${encodeURIComponent(key)}=`)
    )

    if (!cookie) return null

    return decodeURIComponent(cookie.split('=').slice(1).join('='))
  },

  setItem(key, value) {
    document.cookie =
      `${encodeURIComponent(key)}=${encodeURIComponent(value)}; ` +
      `Path=/; SameSite=Lax; Max-Age=3600`
  },

  removeItem(key) {
    document.cookie =
      `${encodeURIComponent(key)}=; Path=/; Max-Age=0; SameSite=Lax`
  }
}

export default cookieStorage