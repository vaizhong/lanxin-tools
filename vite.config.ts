import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'pdf-vendor': ['pdf-lib', 'pdfjs-dist'],
          'image-vendor': ['html2canvas', 'jspdf'],
          'map-vendor': ['leaflet', 'react-leaflet', '@turf/turf', 'proj4'],
        },
      },
    },
  },
})
