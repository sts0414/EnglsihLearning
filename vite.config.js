import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // 題庫獨立成一個檔案：改程式時手機不必重新下載整個題庫（瀏覽器會快取）
        codeSplitting: {
          groups: [{ name: 'words', test: /src[\\/]data[\\/]/ }],
        },
      },
    },
    chunkSizeWarningLimit: 800,
  },
})
