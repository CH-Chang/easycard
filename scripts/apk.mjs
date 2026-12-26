/** Builds the APK and copies it to release/. Finds the SDK and a JDK 21 if not set. */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'

const env = { ...process.env }
const first = (paths) => paths.find((p) => p && existsSync(p))
env.ANDROID_HOME = first([env.ANDROID_HOME, `${env.LOCALAPPDATA}/Android/Sdk`, `${homedir()}/Library/Android/sdk`, `${homedir()}/Android/Sdk`])
env.JAVA_HOME = first([env.JAVA_HOME, 'C:/Program Files/Java/jdk-21', 'C:/Program Files/Android/Android Studio/jbr'])
if (!env.ANDROID_HOME) throw new Error('Android SDK not found, set ANDROID_HOME')

const windows = process.platform === 'win32'
const { status } = spawnSync(windows ? '.\\gradlew.bat' : './gradlew', ['assembleRelease', '--console=plain'], { cwd: 'android', env, stdio: 'inherit', shell: windows })
if (status) process.exit(status)
mkdirSync('release', { recursive: true })
copyFileSync('android/app/build/outputs/apk/release/app-release.apk', 'release/easycard.apk')
console.log(`release/easycard.apk ${(statSync('release/easycard.apk').size / 1e6).toFixed(1)} MB`)
