module.exports = {
  testDir: './tests',
  timeout: 30000,
  reporter: 'list',
  use: {
    screenshot: 'only-on-failure',
    launchOptions: {
      args: ['--disable-web-security']
    }
  },
  projects: [
    {
      name: 'chromium',
      use: { ...chromium }
    }
  ]
}
