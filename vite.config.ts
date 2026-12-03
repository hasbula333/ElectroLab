import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({ base: './', define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0') }, plugins: [react(), tailwindcss()] })
