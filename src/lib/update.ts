/** Finds newer versions on GitHub Releases and installs them from inside the app. */
import { Capacitor, CapacitorHttp, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

const LATEST = import.meta.env.VITE_RELEASE ?? 'https://api.github.com/repos/CH-Chang/easycard/releases/latest'

export const VERSION = __APP_VERSION__
export const CAN_UPDATE = Capacitor.isNativePlatform()

export interface Release {
  version: string
  /** The bullet points of the release notes, up to the first section heading. */
  notes: string[]
  url: string
  size: number
  sha256: string
}

interface GitHubRelease {
  tag_name?: string
  body?: string | null
  assets?: { name: string; size: number; digest?: string | null; browser_download_url: string }[]
}

export function isNewer(candidate: string, current: string): boolean {
  const [a, b] = [candidate, current].map((v) => v.split('.').map(Number))
  const i = a.findIndex((n, k) => n !== b[k])
  return i >= 0 && a[i] > (b[i] ?? 0)
}

/** Returns null for a release the app cannot verify, such as one without a digest. */
export function readRelease(data: GitHubRelease): Release | null {
  const version = /^v(\d+\.\d+\.\d+)$/.exec(data.tag_name ?? '')?.[1]
  const apk = data.assets?.find((a) => a.name.endsWith('.apk'))
  const sha256 = /^sha256:([0-9a-f]{64})$/i.exec(apk?.digest ?? '')?.[1]
  if (!version || !apk || !sha256) return null
  const notes = (data.body ?? '').split(/^#/m)[0].split(/\r?\n/).flatMap((line) => /^[-*] +(.+)/.exec(line)?.[1] ?? [])
  return { version, notes, url: apk.browser_download_url, size: apk.size, sha256 }
}

/** Returns the latest release if it is newer than this app. */
export async function findUpdate(): Promise<Release | null> {
  let response
  try {
    response = await CapacitorHttp.get({ url: LATEST, headers: { Accept: 'application/vnd.github+json' }, connectTimeout: 15_000, readTimeout: 15_000 })
  } catch {
    throw new Error('連不上 GitHub，請檢查網路後再試')
  }
  if (response.status === 403 || response.status === 429) throw new Error('GitHub 查詢次數已達上限，請晚點再試')
  if (response.status !== 200) throw new Error(`GitHub 回應 ${response.status}，請稍後再試`)
  const release = readRelease(typeof response.data === 'string' ? JSON.parse(response.data) : response.data)
  return release && isNewer(release.version, VERSION) ? release : null
}

interface UpdaterPlugin {
  download(options: { url: string; sha256: string; size: number }): Promise<void>
  cancel(): Promise<void>
  install(): Promise<void>
  addListener(event: 'progress', listener: (e: { received: number }) => void): Promise<PluginListenerHandle>
}
const Updater = registerPlugin<UpdaterPlugin>('Updater')

const PROBLEMS: Record<string, string> = {
  NETWORK: '下載中斷，請檢查網路後再試',
  MISMATCH: '下載的檔案和發布的版本不符，已刪除。請再試一次',
  MISSING: '安裝檔已被系統清除，請重新下載',
  NO_INSTALLER: '這支手機不能安裝 APK',
}
const explain = (error: unknown) => new Error(PROBLEMS[(error as { code?: string }).code ?? ''] ?? '更新失敗，請再試一次')

/** Resolves to false when the user cancelled. */
export async function downloadUpdate(release: Release, onProgress: (received: number) => void): Promise<boolean> {
  const listener = await Updater.addListener('progress', (e) => onProgress(e.received))
  try {
    await Updater.download({ url: release.url, sha256: release.sha256, size: release.size })
    return true
  } catch (error) {
    if ((error as { code?: string }).code === 'CANCELLED') return false
    throw explain(error)
  } finally {
    await listener.remove()
  }
}

export const cancelDownload = () => Updater.cancel()
export const installUpdate = () => Updater.install().catch((error) => { throw explain(error) })
