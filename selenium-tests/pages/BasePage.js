const fs = require('fs');
const path = require('path');
const { By, until } = require('selenium-webdriver');

/**
 * Base Page Object providing BASE_URL routing, React-safe input binding,
 * screenshot capture, and execution logging.
 */
class BasePage {
  constructor(driver, config, logFn = () => {}) {
    this.driver = driver;
    this.config = config;
    this.log = logFn;
  }

  urlFor(route = '/') {
    const clean = route.startsWith('/') ? route : `/${route}`;
    return `${this.config.BASE_URL}${clean}`;
  }

  async open(route = '/') {
    const target = this.urlFor(route);
    this.log(`[NAV] GET ${target}`);
    await this.driver.get(target);
  }

  async bodyText() {
    return this.driver.executeScript('return document.body.innerText || ""');
  }

  async waitText(snippet, timeout = 9000) {
    const needle = String(snippet).toLowerCase();
    await this.driver.wait(
      async () => (await this.bodyText()).toLowerCase().includes(needle),
      timeout,
      `Expected text "${snippet}" not found`
    );
  }

  async waitUrlContains(fragment, timeout = 6000) {
    await this.driver.wait(until.urlContains(fragment), timeout);
  }

  async safeClick(el) {
    await this.driver.executeScript(
      'arguments[0].scrollIntoView({block:"center", inline:"nearest", behavior:"instant"});',
      el
    );
    await this.driver.sleep(100);
    await el.click();
  }

  async setReactInput(el, val) {
    await this.driver.executeScript(
      `const el = arguments[0], val = arguments[1];
       const last = el.value;
       const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
       proto.call(el, val);
       if (el._valueTracker) el._valueTracker.setValue(last + '_prev');
       el.dispatchEvent(new Event('input', { bubbles: true }));
       el.dispatchEvent(new Event('change', { bubbles: true }));`,
      el,
      val
    );
    await this.driver.sleep(30);
  }

  async captureScreenshot(name) {
    fs.mkdirSync(this.config.SCREENSHOTS_DIR, { recursive: true });
    const safeName = String(name).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 80);
    const filePath = path.join(this.config.SCREENSHOTS_DIR, `${safeName}.png`);
    const b64 = await this.driver.takeScreenshot();
    fs.writeFileSync(filePath, b64, 'base64');
    this.log(`[SCREENSHOT] Saved ${filePath}`);
    return filePath;
  }

  async findByText(tag, text) {
    return this.driver.findElement(By.xpath(`//${tag}[contains(.,'${text}')]`));
  }
}

module.exports = { BasePage };
