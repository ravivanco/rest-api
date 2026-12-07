export function canSeedDev(nodeEnv: string | undefined, dbHost: string | undefined): boolean {
  return nodeEnv === 'development' &&
    (dbHost === 'localhost' || dbHost === '127.0.0.1' || dbHost === '::1');
}
