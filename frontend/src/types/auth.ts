export interface UserInfo {
  id: number
  email: string
  nombre: string
  rol: string
}

export interface LoginResponse {
  token: string
  expiresInSeconds: number
  user: UserInfo
}

export type AppSection = 'agenda' | 'pacientes' | 'cobros' | 'resumen'
