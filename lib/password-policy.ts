export const PASSWORD_POLICY_HINT =
  "At least 8 characters, including uppercase letters, lowercase letters, and special characters."

export const PASSWORD_POLICY_ERROR =
  "Password must be at least 8 characters and include uppercase letters, lowercase letters, and special characters."

export function getPasswordPolicyError(password: string) {
  if (
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return PASSWORD_POLICY_ERROR
  }

  return null
}
