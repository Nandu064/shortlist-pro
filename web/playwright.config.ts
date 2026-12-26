import {defineConfig} from '@playwright/test'
export default defineConfig({use:{launchOptions:{executablePath:process.env.CHROME_BIN}}})
