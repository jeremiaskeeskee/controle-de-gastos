import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Caminhos relativos: o build em dist/ funciona em qualquer pasta (ex.: Live Server)
  base: './',
  plugins: [react(), tailwindcss()],
})
