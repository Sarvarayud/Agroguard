const { By } = require('selenium-webdriver');
const { BasePage } = require('./BasePage');

/**
 * Page Object covering Splash, Onboarding, Welcome Landing, Login/OTP,
 * Registration, Safety Guidelines, and Location Permission flows.
 */
class AuthPage extends BasePage {
  async openLogin() {
    await this.open('/login');
  }

  async openRegister() {
    await this.open('/register');
  }

  async enterLoginIdentifier(value) {
    const input = await this.driver.findElement(By.css('input'));
    await this.setReactInput(input, value);
    return input;
  }

  async clickSendOtp() {
    await (await this.findByText('button', 'Send 6-Digit OTP')).click();
  }

  async enterOtpCode(code) {
    const otpInput = await this.driver.findElement(By.css('input[placeholder="000000"]'));
    await this.setReactInput(otpInput, code);
    return otpInput;
  }

  async clickVerifyAndContinue() {
    await (await this.findByText('button', 'Verify and continue')).click();
  }

  async clickResendOtp() {
    await (await this.findByText('button', 'Resend OTP')).click();
  }

  async clickAutoFillOtp() {
    await (await this.findByText('button', 'Auto-fill')).click();
  }

  async selectRegion(regionName) {
    const btn = await this.driver.findElement(By.xpath(`//button[normalize-space()='${regionName}']`));
    await btn.click();
  }
}

module.exports = { AuthPage };
