import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { kimiCodeBridge } from './server/kimiCodeBridge.ts'
import { wechatBridge } from './server/wechatBridge.ts'
import { localApiSecurity } from './server/localSecurity.ts'
import { aiBridge } from './server/aiBridge.ts'

export default defineConfig({
  plugins: [vue(), localApiSecurity(), aiBridge(), kimiCodeBridge(), wechatBridge()],
  server: { port: 5173 },
  build: {
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'editor-engine', test: /node_modules[\\/](?:@tiptap|prosemirror)/ },
            { name: 'vue-vendor', test: /node_modules[\\/](?:vue|@vue)/ },
          ],
        },
      },
    },
  },
})
