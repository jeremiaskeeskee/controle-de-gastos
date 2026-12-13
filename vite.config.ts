import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Caminhos relativos: o build em dist/ funciona em qualquer pasta (ex.: Live Server)
  base: './',
  // Só variáveis com estes prefixos vão para o navegador. NEXT_PUBLIC_* são as chaves públicas
  // criadas pela integração Supabase da Vercel (URL e chave anon); as secretas nunca têm esse prefixo.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [react(), tailwindcss()],
})
