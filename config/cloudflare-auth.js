export function oauthEnvironment(env) {
  return Object.fromEntries(Object.entries(env).filter(([name])=> !/^(?:CLOUDFLARE|CF)_(?:API_TOKEN|API_KEY|EMAIL)$/i.test(name)));
}
