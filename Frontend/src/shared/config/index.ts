import appConfig from './appconfig.json'
export * from './env'

export type AppConfig = {
  useDummy: boolean
}

export const config: AppConfig = {
  useDummy: appConfig.useDummy,
}
