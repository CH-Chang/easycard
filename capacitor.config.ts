import type { CapacitorConfig } from '@capacitor/cli'

export default {
  appId: 'io.github.chchang.easycard',
  appName: '嗶一下划算嗎',
  webDir: 'dist',
  backgroundColor: '#e8f0f6',
  plugins: { SystemBars: { style: 'LIGHT' } },
} satisfies CapacitorConfig
