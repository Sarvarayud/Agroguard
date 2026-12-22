const fs = require('fs');
const path = require('path');

/**
 * Shared Mobile Page Object helper supporting both Android APK WebView
 * (UiAutomator2 + Chromedriver) and Pixel 7 mobile emulation via WebdriverIO.
 */
class AppiumBasePage {
  constructor(browser, config, logFn = () => {}) {
    this.browser = browser;
    this.config = config;
    this.log = logFn;
  }

  async open(route = '/') {
    const clean = route.startsWith('/') ? route : `/${route}`;
    const target = `${this.config.BASE_URL}${clean}`;
    this.log(`[NAV] ${target}`);
    await this.browser.url(target);
  }

  async captureScreenshot(name) {
    fs.mkdirSync(this.config.SCREENSHOTS_DIR, { recursive: true });
    const safeName = String(name).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 80);
    const outPath = path.join(this.config.SCREENSHOTS_DIR, `${safeName}.png`);
    await this.browser.saveScreenshot(outPath);
    this.log(`[SCREENSHOT] ${outPath}`);
    return `${safeName}.png`;
  }
}

module.exports = { AppiumBasePage };
