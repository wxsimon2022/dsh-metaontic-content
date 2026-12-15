export function nextVersion(version: string): string {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d?)\.(0|[1-9]\d?)$/.test(version)) {
    throw new Error('版本格式应为 X.Y.Z，后两段必须在 0 到 99 之间')
  }
  const [major, minor, patch] = version.split('.').map(Number)
  if (!Number.isSafeInteger(major) || (major === 0 && minor === 0)) {
    throw new Error('主版本超出安全整数范围或版本低于 0.1.0')
  }
  if (patch < 99) return `${major}.${minor}.${patch + 1}`
  if (minor < 99) return `${major}.${minor + 1}.0`
  if (major === Number.MAX_SAFE_INTEGER) throw new Error('主版本无法再进位')
  return `${major + 1}.0.0`
}
