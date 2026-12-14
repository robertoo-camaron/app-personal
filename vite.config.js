import { defineConfig } from 'vite';
import { resolve } from 'path';

const paginas = ['index', 'entrar', 'configuracion', 'inicio', 'fitness', 'menu', 'recetario', 'finanzas', 'recordatorios', 'sueno', 'ajustes'];
export default defineConfig({
  base: './',
  build: {
    target: ['es2022', 'safari15', 'chrome100'],
    rollupOptions: { input: Object.fromEntries(paginas.map(p => [p, resolve(__dirname, p + '.html')])) }
  },
  server: { host: true }
});
