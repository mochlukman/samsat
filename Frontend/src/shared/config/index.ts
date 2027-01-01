import appConfig from './appconfig.json'

export type AppConfig = {
  useDummy: boolean
}

export const config: AppConfig = {
  useDummy: appConfig.useDummy,
}
