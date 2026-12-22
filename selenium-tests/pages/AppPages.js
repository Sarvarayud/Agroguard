const { By, Key } = require('selenium-webdriver');
const { BasePage } = require('./BasePage');

/**
 * Page Object covering Dashboard, Disease Detection, Yield Prediction,
 * Weather, Alerts, Market/Schemes, Farm Monitoring, Expenses, Analytics, AI, & Profile.
 */
class AppPages extends BasePage {
  async searchTopBar(term) {
    const sInput = await this.driver.findElement(By.css('header input'));
    await this.setReactInput(sInput, term);
    await sInput.sendKeys(Key.ENTER);
  }

  async switchLanguage(code) {
    const sel = await this.driver.findElement(By.css('select[aria-label="Language"]'));
    await sel.findElement(By.css(`option[value="${code}"]`)).click();
  }

  async toggleDarkMode() {
    await this.driver.findElement(By.css('button[aria-label="Toggle dark mode"]')).click();
  }

  async uploadLeafFile(filePath) {
    const fileInput = await this.driver.findElement(By.id('fileUpload'));
    await fileInput.sendKeys(filePath);
  }

  async submitDiseaseAnalysis() {
    const btn = await this.findByText('button', 'Analyse Image');
    await btn.click();
  }

  async selectYieldParams({ crop, area, soil, season }) {
    if (crop) await this.driver.findElement(By.xpath(`//select[@name='crop']/option[text()='${crop}']`)).click();
    if (area !== undefined) await this.setReactInput(await this.driver.findElement(By.css('input[name="area"]')), area);
    if (soil) await this.driver.findElement(By.xpath(`//select[@name='soil']/option[text()='${soil}']`)).click();
    if (season) await this.driver.findElement(By.xpath(`//select[@name='season']/option[text()='${season}']`)).click();
  }
}

module.exports = { AppPages };
