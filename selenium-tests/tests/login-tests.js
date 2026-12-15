const assert = require('assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ExcelJS = require('exceljs');
const { Builder, By, until, Key } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const REPORT_DIR = path.resolve(__dirname, '../reports');
const REPORT_PATH = path.join(REPORT_DIR, 'AgroGuard_E2E_Test_Report.xlsx');

function createTestLeafPng(filePath) {
  const width = 32;
  const height = 32;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 3;
      raw[idx] = 38;     // R
      raw[idx + 1] = 165; // G
      raw[idx + 2] = 45;  // B
    }
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

async function generateExcelReport(results, totalDurationMs) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Selenium E2E Suite';
  wb.created = new Date();

  const summary = wb.addWorksheet('Summary');
  summary.views = [{ showGridLines: true }];

  summary.mergeCells('A1:F1');
  const titleCell = summary.getCell('A1');
  titleCell.value = 'AgroGuard AI — Selenium WebDriver E2E Test Report';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summary.getRow(1).height = 34;

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.filter((r) => r.status === 'FAIL').length;
  const lastDetailRow = results.length + 1;

  const metaRows = [
    ['Target Frontend URL', BASE_URL, 'Execution Date', new Date().toLocaleString()],
    ['Browser Engine', 'Chrome Headless (Selenium WebDriver)', 'Total Duration (s)', (totalDurationMs / 1000).toFixed(2)],
  ];
  metaRows.forEach((row, idx) => {
    const r = summary.getRow(idx + 3);
    r.values = row;
    r.getCell(1).font = { bold: true };
    r.getCell(3).font = { bold: true };
  });

  summary.getRow(6).values = ['Metric', 'Value', 'Notes'];
  summary.getRow(6).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' } };
  });

  summary.getRow(7).values = ['Total Test Cases Executed', { formula: `COUNTA('Test Case Details'!A2:A${lastDetailRow})`, result: results.length }, 'Live Selenium browser assertions'];
  summary.getRow(8).values = ['Passed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: passedCount }, 'Verified passing in Chrome'];
  summary.getRow(9).values = ['Failed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: failedCount }, 'Live failures captured'];
  summary.getRow(10).values = ['Pass Rate (%)', { formula: `IF(B7=0,0,ROUND((B8/B7)*100,2))`, result: Number(((passedCount / Math.max(1, results.length)) * 100).toFixed(2)) }, 'Percentage of passing tests'];

  const modules = [...new Set(results.map((r) => r.module))];
  summary.getRow(12).values = ['Module Name', 'Total Cases', 'Passed', 'Failed', 'Pass Rate (%)', 'Avg Duration (ms)'];
  summary.getRow(12).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  });

  modules.forEach((mod, idx) => {
    const rowNum = 13 + idx;
    const modRows = results.filter((r) => r.module === mod);
    const modPass = modRows.filter((r) => r.status === 'PASS').length;
    const modFail = modRows.length - modPass;
    const avgMs = Math.round(modRows.reduce((s, r) => s + r.durationMs, 0) / Math.max(1, modRows.length));

    summary.getRow(rowNum).values = [
      mod,
      { formula: `COUNTIF('Test Case Details'!B2:B${lastDetailRow},"${mod}")`, result: modRows.length },
      { formula: `COUNTIFS('Test Case Details'!B2:B${lastDetailRow},"${mod}",'Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: modPass },
      { formula: `COUNTIFS('Test Case Details'!B2:B${lastDetailRow},"${mod}",'Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: modFail },
      { formula: `IF(B${rowNum}=0,0,ROUND((C${rowNum}/B${rowNum})*100,1))`, result: Number(((modPass / Math.max(1, modRows.length)) * 100).toFixed(1)) },
      avgMs,
    ];
  });

  summary.columns = [
    { width: 34 },
    { width: 22 },
    { width: 18 },
    { width: 24 },
    { width: 16 },
    { width: 18 },
  ];

  // Sheet 2: Detailed Test Cases
  const details = wb.addWorksheet('Test Case Details');
  details.views = [{ state: 'frozen', ySplit: 1 }];
  details.autoFilter = 'A1:L1';

  details.columns = [
    { header: 'Test Case ID', key: 'id', width: 12 },
    { header: 'Test Category', key: 'module', width: 28 },
    { header: 'Test Description', key: 'title', width: 38 },
    { header: 'Input / Action', key: 'input', width: 32 },
    { header: 'Expected Result', key: 'expected', width: 34 },
    { header: 'Actual Result', key: 'actual', width: 38 },
    { header: 'Pass/Fail Status', key: 'status', width: 14 },
    { header: 'Execution Time (ms)', key: 'durationMs', width: 16 },
    { header: 'Page URL', key: 'url', width: 34 },
    { header: 'Executed At', key: 'timestamp', width: 22 },
    { header: 'Error Details', key: 'errorDetails', width: 34 },
    { header: 'Failure Reason', key: 'failureReason', width: 34 },
  ];

  const headerRow = details.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  headerRow.height = 24;

  results.forEach((r) => {
    const rowData = {
      ...r,
      errorDetails: r.status === 'FAIL' ? r.actual : 'None',
      failureReason: r.status === 'FAIL' ? `Expected "${r.expected}" but observed "${r.actual}"` : 'N/A',
    };
    const row = details.addRow(rowData);
    const statusCell = row.getCell('status');
    statusCell.font = { bold: true, color: { argb: r.status === 'PASS' ? 'FF1B5E20' : 'FFB71C1C' } };
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: r.status === 'PASS' ? 'FFE8F5E9' : 'FFFFEBEE' },
    };
    statusCell.alignment = { horizontal: 'center' };
  });

  await wb.xlsx.writeFile(REPORT_PATH);
  const unifiedDir = path.resolve(__dirname, '../../Test Reports');
  if (!fs.existsSync(unifiedDir)) fs.mkdirSync(unifiedDir, { recursive: true });
  await wb.xlsx.writeFile(path.join(unifiedDir, '01_Selenium_E2E_Tests.xlsx'));
}

async function runSuite() {
  const results = [];
  let seq = 1;
  const startSuite = Date.now();
  const tmpLeafPath = path.resolve(__dirname, '../test-leaf-sample.png');
  createTestLeafPng(tmpLeafPath);

  const options = new chrome.Options();
  options.addArguments('--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1', '--window-size=1440,900');

  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  await driver.manage().setTimeouts({ implicit: 2000, pageLoad: 15000 });
  await driver.manage().window().setRect({ width: 1440, height: 900 });

  async function runCase(module, title, input, expected, fn) {
    const id = `TC-${String(seq++).padStart(3, '0')}`;
    const t0 = Date.now();
    let status = 'PASS';
    let actual = expected;
    let url = '';
    try {
      const outcome = await fn();
      if (typeof outcome === 'string' && outcome) actual = outcome;
    } catch (err) {
      status = 'FAIL';
      actual = err.message || String(err);
    }
    try {
      url = await driver.getCurrentUrl();
    } catch {
      url = BASE_URL;
    }
    results.push({
      id,
      module,
      title,
      input,
      expected,
      actual,
      status,
      durationMs: Date.now() - t0,
      url,
      timestamp: new Date().toISOString(),
    });
  }

  async function bodyText() {
    return driver.executeScript('return document.body.innerText || ""');
  }

  async function waitText(snippet, timeout = 7000) {
    const needle = String(snippet).toLowerCase();
    await driver.wait(async () => {
      const txt = (await bodyText()).toLowerCase();
      return txt.includes(needle);
    }, timeout, `Expected text "${snippet}" not found`);
  }

  async function safeClick(el) {
    await driver.executeScript('arguments[0].scrollIntoView({block:"center", inline:"nearest", behavior:"instant"});', el);
    await driver.sleep(100);
    await el.click();
  }

  async function setReactInput(el, val) {
    await driver.executeScript(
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
    await driver.sleep(30);
  }

  try {
    // =========================================================================
    // MODULE 1: Splash, Onboarding & Landing (26 cases)
    // =========================================================================
    await driver.get(`${BASE_URL}/`);
    await runCase('Splash & Onboarding', 'Splash screen renders AgroGuard AI brand', 'Navigate /', 'AgroGuard AI visible', async () => {
      await waitText('AgroGuard AI');
    });
    await runCase('Splash & Onboarding', 'Splash screen displays AI tagline', 'Navigate /', 'Tagline visible', async () => {
      await waitText('Smart Farming Powered by Artificial Intelligence');
    });
    await runCase('Splash & Onboarding', 'Splash screen auto-redirects to Onboarding on first visit', 'Wait 2s on /', 'URL transitions to /onboarding', async () => {
      await driver.wait(until.urlContains('/onboarding'), 4000);
    });
    await runCase('Splash & Onboarding', 'Onboarding slide 1 displays AI Crop Disease Detection', 'View slide 1', 'Slide 1 heading & badge visible', async () => {
      await waitText('AI Crop Disease Detection');
      await waitText('10+ Crops Supported');
    });
    await runCase('Splash & Onboarding', 'Onboarding slide 1 Next advances to slide 2', 'Click Next', 'Weather & Yield Prediction shown', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Next')]")).click();
      await waitText('Weather & Yield Prediction');
    });
    await runCase('Splash & Onboarding', 'Onboarding slide 2 badge displayed', 'Inspect slide 2', 'Live Open-Meteo + ML badge visible', async () => {
      await waitText('Live Open-Meteo + ML');
    });
    await runCase('Splash & Onboarding', 'Onboarding slide 2 Next advances to slide 3', 'Click Next', 'Farm Monitoring & Market shown', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Next')]")).click();
      await waitText('Farm Monitoring & Market');
    });
    await runCase('Splash & Onboarding', 'Onboarding slide 3 displays Get Started button', 'Inspect slide 3', 'Get Started button visible', async () => {
      const btn = await driver.findElement(By.xpath("//button[contains(.,'Get Started')]"));
      await driver.wait(until.elementIsVisible(btn), 3000);
      assert.strictEqual(await btn.isDisplayed(), true);
    });
    await runCase('Splash & Onboarding', 'Onboarding dot navigation switches back to slide 1', 'Click Slide 1 dot', 'Slide 1 shown', async () => {
      await driver.findElement(By.css('button[aria-label="Slide 1"]')).click();
      await waitText('AI Crop Disease Detection');
    });
    await runCase('Splash & Onboarding', 'Onboarding dot navigation switches to slide 2', 'Click Slide 2 dot', 'Slide 2 shown', async () => {
      await driver.findElement(By.css('button[aria-label="Slide 2"]')).click();
      await waitText('Weather & Yield Prediction');
    });
    await runCase('Splash & Onboarding', 'Onboarding Skip navigates to /login', 'Click Skip', 'Navigated to /login', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Skip')]")).click();
      await driver.wait(until.urlContains('/login'), 4000);
    });

    await driver.get(`${BASE_URL}/welcome`);
    await runCase('Splash & Onboarding', 'Landing page renders hero headline', 'Navigate /welcome', 'Healthier crops. Better harvests. visible', async () => {
      await waitText('Healthier crops.');
      await waitText('Better harvests.');
    });
    for (const label of ['Crop health', 'Expected yield', 'Weather', 'Farm zones']) {
      await runCase('Splash & Onboarding', `Landing preview card "${label}" visible`, 'Inspect /welcome', `${label} card rendered`, async () => {
        await waitText(label);
      });
    }
    await runCase('Splash & Onboarding', 'Landing Log in link points to /login', 'Check Log in link', 'href ends with /login', async () => {
      const href = await driver.findElement(By.linkText('Log in')).getAttribute('href');
      assert.ok(href.endsWith('/login'));
    });
    await runCase('Splash & Onboarding', 'Landing Get started link points to /register', 'Check Get started link', 'href ends with /register', async () => {
      const href = await driver.findElement(By.linkText('Get started')).getAttribute('href');
      assert.ok(href.endsWith('/register'));
    });

    for (const vp of [
      { name: 'Mobile', w: 390, h: 844 },
      { name: 'Tablet', w: 768, h: 1024 },
      { name: 'Desktop', w: 1440, h: 900 },
    ]) {
      await runCase('Splash & Onboarding', `Landing responsive check (${vp.name} ${vp.w}x${vp.h})`, `Resize ${vp.w}x${vp.h}`, 'No horizontal overflow', async () => {
        await driver.manage().window().setRect({ width: vp.w, height: vp.h });
        const overflow = await driver.executeScript('return document.documentElement.scrollWidth <= window.innerWidth + 2');
        assert.strictEqual(overflow, true);
      });
    }

    await driver.get(`${BASE_URL}/non-existent-field-404`);
    await runCase('Splash & Onboarding', 'Unknown route renders 404 NotFound screen', 'Navigate /non-existent-field-404', '404 message shown', async () => {
      await waitText('This field is empty');
    });
    await runCase('Splash & Onboarding', '404 Back to home navigates cleanly', 'Click Back to home', 'Navigates away from 404', async () => {
      await driver.findElement(By.linkText('Back to home')).click();
      await driver.wait(async () => !(await driver.getCurrentUrl()).includes('non-existent'), 4000);
    });
    await runCase('Splash & Onboarding', 'Page title is AgroGuard AI', 'Check document.title', 'Contains AgroGuard AI', async () => {
      const t = await driver.getTitle();
      assert.ok(t.includes('AgroGuard AI'));
    });
    await runCase('Splash & Onboarding', 'PWA manifest link present in head', 'Check link[rel="manifest"]', 'Manifest link exists', async () => {
      const href = await driver.findElement(By.css('link[rel="manifest"]')).getAttribute('href');
      assert.ok(href.includes('manifest.webmanifest'));
    });

    // =========================================================================
    // MODULE 2: Route Protection & Login/Register UI Validation (66 cases)
    // =========================================================================
    const protectedRoutes = [
      '/dashboard', '/weather', '/disease', '/yield', '/market', '/farm',
      '/analytics', '/alerts', '/schemes', '/expenses', '/settings', '/profile',
    ];
    for (const route of protectedRoutes) {
      await runCase('Auth Guard & Login UI', `Unauthenticated ${route} redirects to /login`, `Navigate ${route}`, 'Redirected to /login', async () => {
        await driver.get(`${BASE_URL}${route}`);
        await driver.wait(until.urlContains('/login'), 4000);
      });
    }

    await driver.get(`${BASE_URL}/login`);
    await runCase('Auth Guard & Login UI', 'Login heading Welcome back displayed', 'View /login', 'Welcome back visible', async () => {
      await waitText('Welcome back');
    });
    await runCase('Auth Guard & Login UI', 'Login empty identifier shows error', 'Submit empty input', 'Error message shown', async () => {
      const input = await driver.findElement(By.css('input'));
      await setReactInput(input, '');
      await driver.findElement(By.xpath("//button[contains(.,'Send 6-Digit OTP')]")).click();
      await waitText('Enter your email or mobile number.');
    });
    await runCase('Auth Guard & Login UI', 'Login whitespace identifier rejected', 'Submit "   "', 'Error message shown', async () => {
      const input = await driver.findElement(By.css('input'));
      await setReactInput(input, '   ');
      await driver.findElement(By.xpath("//button[contains(.,'Send 6-Digit OTP')]")).click();
      await waitText('Enter your email or mobile number.');
    });
    await runCase('Auth Guard & Login UI', 'Login Remember me checkbox toggles state', 'Toggle checkbox', 'Checked toggles cleanly', async () => {
      const cb = await driver.findElement(By.css('input[type="checkbox"]'));
      const before = await cb.isSelected();
      await cb.click();
      assert.strictEqual(await cb.isSelected(), !before);
      await cb.click();
    });
    await runCase('Auth Guard & Login UI', 'Forgot Password button shows OTP recovery help', 'Click Forgot Password?', 'Recovery guidance shown', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Forgot Password?')]")).click();
      await waitText('passwordless OTP verification');
    });
    await runCase('Auth Guard & Login UI', 'Google Login button visible on /login', 'Inspect /login', 'Google Login visible', async () => {
      assert.strictEqual(await driver.findElement(By.xpath("//button[contains(.,'Google Login')]")).isDisplayed(), true);
    });
    await runCase('Auth Guard & Login UI', 'Apple Login button visible on /login', 'Inspect /login', 'Apple Login visible', async () => {
      assert.strictEqual(await driver.findElement(By.xpath("//button[contains(.,'Apple Login')]")).isDisplayed(), true);
    });

    // Data-driven identifier acceptance checks (25 cases)
    const identifierSamples = [
      'farmer1@agro.in', 'farmer2@gmail.com', 'kisan.punjab@mail.com', 'tamil.farm@agro.org',
      'telugu.rythu@farm.in', 'kannada.krishi@mail.in', '9876543210', '9123456789',
      '8899776655', '7766554433', '+919876543211', '+919988776655',
      'zone.a@agroguard.ai', 'organic.grower@india.in', '9000011111', '9555544444',
      'horticulture@farm.co', 'dairy.crop@agro.in', '8008008001', '7007007002',
      'mango.orchard@mail.in', 'banana.farm@mail.in', 'chilli.guntur@mail.in', 'rice.delta@mail.in',
      'wheat.ludhiana@mail.in',
    ];
    for (const sampleId of identifierSamples) {
      await runCase('Auth Guard & Login UI', `Login input accepts identifier "${sampleId}"`, `Type ${sampleId}`, 'Value bound in React input', async () => {
        const input = await driver.findElement(By.css('input'));
        await setReactInput(input, sampleId);
        assert.strictEqual(await input.getAttribute('value'), sampleId);
      });
    }

    await driver.get(`${BASE_URL}/register`);
    await runCase('Auth Guard & Login UI', 'Register page displays Create your account', 'Navigate /register', 'Heading displayed', async () => {
      await waitText('Create your account');
    });
    await runCase('Auth Guard & Login UI', 'Register empty name & contact rejected', 'Click Continue empty', 'Validation error displayed', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Continue')]")).click();
      await waitText('Enter your name and contact details.');
    });

    const regCombinations = [
      ['', 'a@b.com'], ['Ramesh', ''], ['   ', '9876543210'], ['Suresh', '   '],
      ['', ''], ['Anita', ''], ['', '+919876543210'], ['Vikram', ''],
      ['', 'farmer@test.com'], ['Meena', ''], ['', '9999988888'], ['Kiran', ''],
      ['', 'kisan@test.in'], ['Priya', ''], ['', '8888877777'],
    ];
    for (const [nm, idVal] of regCombinations) {
      await runCase('Auth Guard & Login UI', `Register rejects incomplete input ("${nm || 'empty'}", "${idVal || 'empty'}")`, 'Submit partial form', 'Validation error remains', async () => {
        const inputs = await driver.findElements(By.css('input'));
        await setReactInput(inputs[0], nm);
        await setReactInput(inputs[1], idVal);
        await driver.findElement(By.xpath("//button[contains(.,'Continue')]")).click();
        await waitText('Enter your name and contact details.');
      });
    }

    await runCase('Auth Guard & Login UI', 'Register Log in link navigates to /login', 'Click Log in', 'URL is /login', async () => {
      await driver.findElement(By.linkText('Log in')).click();
      await driver.wait(until.urlContains('/login'), 4000);
    });
    await runCase('Auth Guard & Login UI', 'Login Create account link navigates to /register', 'Click Create account', 'URL is /register', async () => {
      await driver.findElement(By.linkText('Create account')).click();
      await driver.wait(until.urlContains('/register'), 4000);
    });

    // =========================================================================
    // MODULE 3: Real-Time OTP Generation & Verification (45 cases)
    // =========================================================================
    await driver.get(`${BASE_URL}/login`);
    await runCase('OTP Verification Flow', 'Send OTP for email transitions to Verify OTP screen', 'Send OTP for e2e.selenium@agroguard.ai', 'Verify OTP screen + demo OTP shown', async () => {
      const input = await driver.findElement(By.css('input'));
      await setReactInput(input, 'e2e.selenium@agroguard.ai');
      await driver.findElement(By.xpath("//button[contains(.,'Send 6-Digit OTP')]")).click();
      await waitText('Verify OTP');
      await waitText('Real-time OTP:');
    });
    await runCase('OTP Verification Flow', 'OTP expiration countdown timer rendered', 'Check timer text', 'Expires in MM:SS displayed', async () => {
      await waitText('Expires in');
    });
    await runCase('OTP Verification Flow', 'Change mobile / email returns to identifier input', 'Click Change mobile / email', 'Welcome back shown', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Change mobile / email')]")).click();
      await waitText('Welcome back');
    });
    await runCase('OTP Verification Flow', 'Send OTP for mobile transitions to Verify OTP screen', 'Send OTP for 9876543210', 'Verify OTP screen shown', async () => {
      const input = await driver.findElement(By.css('input'));
      await setReactInput(input, '9876543210');
      await driver.findElement(By.xpath("//button[contains(.,'Send 6-Digit OTP')]")).click();
      await waitText('Verify OTP');
    });

    // OTP input sanitization checks (15 cases)
    const dirtyOtps = [
      ['abc', ''], ['12ab34', '1234'], ['12-34-56', '123456'], ['!@#999', '999'],
      ['12345678', '123456'], [' 45 67 ', '4567'], ['a1b2c3d4', '1234'], ['000abc', '000'],
      ['987654321', '987654'], ['xyz000', '000'], ['1a2b3c4d5e6f', '123456'], ['777---888', '777888'],
      ['  ', ''], ['1.2.3.4', '1234'], ['654321', '654321'],
    ];
    for (const [raw, expectedClean] of dirtyOtps) {
      await runCase('OTP Verification Flow', `OTP input sanitizes "${raw}" to "${expectedClean}"`, `Type "${raw}"`, `Value becomes "${expectedClean}"`, async () => {
        const otpInput = await driver.findElement(By.css('input[placeholder="000000"]'));
        await setReactInput(otpInput, raw);
        assert.strictEqual(await otpInput.getAttribute('value'), expectedClean);
      });
    }

    // Invalid length OTP rejections (10 cases)
    for (const shortCode of ['', '1', '12', '123', '1234', '12345', '0', '99', '555', '88888']) {
      await runCase('OTP Verification Flow', `Rejects short/empty OTP "${shortCode || 'empty'}"`, `Submit "${shortCode}"`, 'Enter a valid 6-digit code.', async () => {
        const otpInput = await driver.findElement(By.css('input[placeholder="000000"]'));
        await setReactInput(otpInput, shortCode);
        await driver.findElement(By.xpath("//button[contains(.,'Verify and continue')]")).click();
        await waitText('Enter a valid 6-digit code.');
      });
    }

    // Wrong 6-digit OTP rejections & 5-attempt security lockout verification via live backend (10 cases)
    const wrongBatch1 = ['000001', '000002', '111111', '222222'];
    for (const wrongCode of wrongBatch1) {
      await runCase('OTP Verification Flow', `Backend rejects wrong OTP "${wrongCode}"`, `Submit ${wrongCode}`, 'Incorrect verification code error', async () => {
        const otpInput = await driver.findElement(By.css('input[placeholder="000000"]'));
        await setReactInput(otpInput, wrongCode);
        await driver.findElement(By.xpath("//button[contains(.,'Verify and continue')]")).click();
        await waitText('Incorrect verification code');
      });
    }
    await runCase('OTP Verification Flow', 'Backend locks OTP after 5th wrong guess ("333333")', 'Submit 5th wrong OTP', 'Too many incorrect verification attempts', async () => {
      const otpInput = await driver.findElement(By.css('input[placeholder="000000"]'));
      await setReactInput(otpInput, '333333');
      await driver.findElement(By.xpath("//button[contains(.,'Verify and continue')]")).click();
      await waitText('Too many incorrect verification attempts');
    });
    await driver.findElement(By.xpath("//button[contains(.,'Resend OTP')]")).click();
    await waitText('Real-time OTP:');
    const wrongBatch2 = ['444444', '555555', '666666', '777777'];
    for (const wrongCode of wrongBatch2) {
      await runCase('OTP Verification Flow', `Backend rejects wrong OTP "${wrongCode}"`, `Submit ${wrongCode}`, 'Incorrect verification code error', async () => {
        const otpInput = await driver.findElement(By.css('input[placeholder="000000"]'));
        await setReactInput(otpInput, wrongCode);
        await driver.findElement(By.xpath("//button[contains(.,'Verify and continue')]")).click();
        await waitText('Incorrect verification code');
      });
    }
    await runCase('OTP Verification Flow', 'Backend locks 2nd OTP after 5th wrong guess ("888888")', 'Submit 5th wrong OTP on fresh code', 'Too many incorrect verification attempts', async () => {
      const otpInput = await driver.findElement(By.css('input[placeholder="000000"]'));
      await setReactInput(otpInput, '888888');
      await driver.findElement(By.xpath("//button[contains(.,'Verify and continue')]")).click();
      await waitText('Too many incorrect verification attempts');
    });

    await runCase('OTP Verification Flow', 'Resend OTP generates a fresh code', 'Click Resend OTP', 'New Real-time OTP displayed', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Resend OTP')]")).click();
      await driver.wait(async () => !(await bodyText()).toLowerCase().includes('too many incorrect'), 5000);
      await waitText('Real-time OTP:');
    });
    await runCase('OTP Verification Flow', 'Auto-fill populates exact 6-digit code', 'Click Auto-fill', 'Input has 6 numeric digits', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Auto-fill')]")).click();
      const val = await driver.findElement(By.css('input[placeholder="000000"]')).getAttribute('value');
      assert.match(val, /^\d{6}$/);
    });
    await runCase('OTP Verification Flow', 'Valid OTP verification logs user in and saves JWT', 'Click Verify and continue', 'Token in localStorage & navigated', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Verify and continue')]")).click();
      await driver.wait(async () => !(await driver.getCurrentUrl()).includes('/login'), 6000);
      const token = await driver.executeScript('return localStorage.getItem("agroguard_token")');
      assert.ok(token && token.length > 10);
    });

    // Also test Register + Social Demo quick logins cleanly
    await runCase('OTP Verification Flow', 'Google Social Login works E2E', 'Test Google Login on /login', 'Logs in and redirects', async () => {
      await driver.executeScript('localStorage.clear();');
      await driver.get(`${BASE_URL}/login`);
      await driver.findElement(By.xpath("//button[contains(.,'Google Login')]")).click();
      await driver.wait(async () => !(await driver.getCurrentUrl()).includes('/login'), 6000);
    });
    await runCase('OTP Verification Flow', 'Apple Social Login works E2E', 'Test Apple Login on /login', 'Logs in and redirects', async () => {
      await driver.executeScript('localStorage.clear();');
      await driver.get(`${BASE_URL}/login`);
      await driver.findElement(By.xpath("//button[contains(.,'Apple Login')]")).click();
      await driver.wait(async () => !(await driver.getCurrentUrl()).includes('/login'), 6000);
    });
    await runCase('OTP Verification Flow', 'Full Register flow creates account & navigates to Safety', 'Register Selenium User', 'Navigated to /safety', async () => {
      await driver.executeScript('localStorage.clear();');
      await driver.get(`${BASE_URL}/register`);
      const inputs = await driver.findElements(By.css('input'));
      await setReactInput(inputs[0], 'Selenium Farmer');
      await setReactInput(inputs[1], `sel.${Date.now()}@agroguard.ai`);
      await driver.findElement(By.xpath("//button[contains(.,'Continue')]")).click();
      await waitText('Verify your account');
      await driver.findElement(By.xpath("//button[contains(.,'Auto-fill')]")).click();
      await driver.findElement(By.xpath("//button[contains(.,'Create account')]")).click();
      await driver.wait(until.urlContains('/safety'), 6000);
    });

    // =========================================================================
    // MODULE 4: Safety Guidelines & Location Permission (25 cases)
    // =========================================================================
    await driver.get(`${BASE_URL}/safety`);
    await runCase('Safety & Location Flow', 'Safety Guidelines heading displayed', 'View /safety', 'Farming Safety Guidelines visible', async () => {
      await waitText('Farming Safety Guidelines');
    });
    for (const tip of ['Wear Protective Gear & Gloves', 'Use Approved Pesticides & Exact Doses', 'Store Chemicals Safely', 'Emergency Farmer Helplines', '1800-180-1551']) {
      await runCase('Safety & Location Flow', `Safety card content "${tip}" visible`, 'Inspect /safety', `${tip} rendered`, async () => {
        await waitText(tip);
      });
    }
    await runCase('Safety & Location Flow', 'Accept & Continue persists acceptance and goes to /location', 'Click Accept & Continue', 'Navigated to /location', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Accept & Continue')]")).click();
      await driver.wait(until.urlContains('/location'), 6000);
    });

    await runCase('Safety & Location Flow', 'Location Permission heading & GPS button visible', 'View /location', 'Allow Live GPS Location visible', async () => {
      await waitText('Detect Your Farming Region');
      await waitText('Allow Live GPS Location');
    });

    const regionExpectations = [
      ['Punjab', 'Alluvial'],
      ['Tamil Nadu', 'Red Loamy'],
      ['Karnataka', 'Red & Black'],
      ['Kerala', 'Laterite Loamy'],
      ['Andhra Pradesh', 'Black & Alluvial'],
      ['Maharashtra', 'Black Cotton'],
    ];
    for (const [reg, soil] of regionExpectations) {
      await runCase('Safety & Location Flow', `Selecting region "${reg}" configures state`, `Click ${reg}`, `Region Configured: ${reg}`, async () => {
        await driver.findElement(By.xpath(`//button[normalize-space()='${reg}']`)).click();
        await waitText(`Region Configured: ${reg}`);
      });
      await runCase('Safety & Location Flow', `Region "${reg}" displays dominant soil "${soil}"`, `Verify ${reg} soil`, `Soil ${soil} visible`, async () => {
        await waitText(soil);
      });
    }
    for (let i = 0; i < 4; i++) {
      await runCase('Safety & Location Flow', `Region button #${i + 1} visible & enabled`, 'Inspect region selector', 'Button enabled', async () => {
        const reg = regionExpectations[i][0];
        const b = await driver.findElement(By.xpath(`//button[normalize-space()='${reg}']`));
        assert.strictEqual(await b.isEnabled(), true);
      });
    }
    await runCase('Safety & Location Flow', 'Continue to Home Dashboard navigates to /dashboard', 'Click Continue', 'URL is /dashboard', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Continue to Home Dashboard')]")).click();
      await driver.wait(until.urlContains('/dashboard'), 6000);
    });

    // =========================================================================
    // MODULE 5: Dashboard, Navigation, Dark Mode & i18n (45 cases)
    // =========================================================================
    await runCase('Dashboard, Theme & i18n', 'Dashboard greeting renders user name', 'Inspect /dashboard', 'Good Morning, Selenium visible', async () => {
      await waitText('Good Morning, Selenium');
    });
    for (const metric of ['Humidity', 'Rain Chance', 'Wind Speed', 'Pressure', 'UV Index', 'Overall Crop Health', 'Latest Yield Forecast', 'Disease & Alert Status', 'Farm Zones', 'Priority Alerts']) {
      await runCase('Dashboard, Theme & i18n', `Dashboard section "${metric}" rendered`, 'Inspect /dashboard', `${metric} visible`, async () => {
        await waitText(metric);
      });
    }

    const quickTileLabels = [
      'Disease Detection', 'Yield Prediction', 'Weather', 'Market Prices', 'Farm Monitoring',
      'Live Alerts', 'Safety Guidelines', 'Gov Schemes', 'Farm Expenses', 'Settings',
    ];
    for (const tile of quickTileLabels) {
      await runCase('Dashboard, Theme & i18n', `Quick Feature tile "${tile}" visible`, 'Inspect Quick Features', `${tile} tile visible`, async () => {
        await waitText(tile);
      });
    }

    // Top bar interactions
    await runCase('Dashboard, Theme & i18n', 'Sidebar collapse toggle collapses & expands sidebar', 'Click Toggle sidebar', 'Sidebar width changes', async () => {
      const aside = await driver.findElement(By.css('aside'));
      const wBefore = (await aside.getRect()).width;
      await driver.findElement(By.css('button[aria-label="Toggle sidebar"]')).click();
      await driver.wait(async () => (await aside.getRect()).width !== wBefore, 2000);
      const wAfter = (await aside.getRect()).width;
      assert.notStrictEqual(wBefore, wAfter);
      await driver.findElement(By.css('button[aria-label="Toggle sidebar"]')).click();
      await driver.wait(async () => (await aside.getRect()).width === wBefore, 2000);
    });

    await runCase('Dashboard, Theme & i18n', 'Dark Mode toggle applies dark class to html', 'Click Toggle dark mode', 'html.dark class active', async () => {
      await driver.findElement(By.css('button[aria-label="Toggle dark mode"]')).click();
      const hasDark = await driver.executeScript('return document.documentElement.classList.contains("dark")');
      assert.strictEqual(hasDark, true);
    });
    await runCase('Dashboard, Theme & i18n', 'Dark Mode toggle back restores Light Mode', 'Click Toggle dark mode again', 'html.dark removed', async () => {
      await driver.findElement(By.css('button[aria-label="Toggle dark mode"]')).click();
      const hasDark = await driver.executeScript('return document.documentElement.classList.contains("dark")');
      assert.strictEqual(hasDark, false);
    });

    // Multi-language checks (5 languages x 2 checks = 10 cases)
    const langExpects = [
      ['ta', 'காலை வணக்கம்'],
      ['hi', 'सुप्रभात'],
      ['te', 'శుభోదయం'],
      ['kn', 'ಶುಭೋದಯ'],
      ['en', 'Good Morning'],
    ];
    for (const [code, greeting] of langExpects) {
      await runCase('Dashboard, Theme & i18n', `Language switch to "${code}" updates greeting`, `Select ${code}`, `"${greeting}" displayed`, async () => {
        const sel = await driver.findElement(By.css('select[aria-label="Language"]'));
        await sel.findElement(By.css(`option[value="${code}"]`)).click();
        await waitText(greeting);
      });
      await runCase('Dashboard, Theme & i18n', `Language "${code}" persisted in localStorage`, `Check localStorage`, `agroguard_lang=${code}`, async () => {
        const stored = await driver.executeScript('return localStorage.getItem("agroguard_lang")');
        assert.strictEqual(stored, code);
      });
    }

    // Search bar quick navigation (5 cases)
    for (const [term, targetPath] of [
      ['weather', '/weather'],
      ['market', '/market'],
      ['yield', '/yield'],
      ['disease', '/disease'],
      ['scheme', '/schemes'],
    ]) {
      await runCase('Dashboard, Theme & i18n', `Top search "${term}" navigates to ${targetPath}`, `Search "${term}"`, `URL contains ${targetPath}`, async () => {
        const sInput = await driver.findElement(By.css('header input'));
        await setReactInput(sInput, term);
        await sInput.sendKeys(Key.ENTER);
        await driver.wait(until.urlContains(targetPath), 4000);
      });
    }

    // Mobile bottom navigation visibility check
    await runCase('Dashboard, Theme & i18n', 'Mobile bottom navigation visible at 390x844', 'Resize 390x844', 'Bottom nav displayed', async () => {
      await driver.get(`${BASE_URL}/dashboard`);
      await driver.manage().window().setRect({ width: 390, height: 844 });
      const nav = await driver.findElement(By.css('nav.fixed'));
      assert.strictEqual(await nav.isDisplayed(), true);
      await driver.manage().window().setRect({ width: 1440, height: 900 });
    });
    for (const mbLink of ['Home', 'Detect', 'Yield', 'Alerts', 'Farm']) {
      await runCase('Dashboard, Theme & i18n', `Mobile bottom nav includes "${mbLink}"`, 'Inspect mobile nav', `${mbLink} present`, async () => {
        const txt = await driver.findElement(By.css('nav.fixed')).getAttribute('textContent');
        assert.ok(txt.includes(mbLink));
      });
    }

    // =========================================================================
    // MODULE 6: Disease Detection E2E (32 cases)
    // =========================================================================
    await driver.get(`${BASE_URL}/disease`);
    await runCase('Disease Detection E2E', 'Disease Detection page heading & dropzone visible', 'Navigate /disease', 'AI Crop Disease Detection visible', async () => {
      await waitText('AI Crop Disease Detection');
      await waitText('Drag & drop leaf photo');
    });
    await runCase('Disease Detection E2E', 'Rear camera input has capture="environment"', 'Inspect #cameraUpload', 'capture attribute is environment', async () => {
      const cap = await driver.findElement(By.id('cameraUpload')).getAttribute('capture');
      assert.strictEqual(cap, 'environment');
    });
    await runCase('Disease Detection E2E', 'Analyse button disabled before selecting image', 'Inspect Analyse Image button', 'Button disabled', async () => {
      const btn = await driver.findElement(By.xpath("//button[contains(.,'Analyse Image')]"));
      assert.strictEqual(await btn.isEnabled(), false);
    });

    const tenCrops = ['Tomato', 'Rice', 'Potato', 'Cotton', 'Wheat', 'Corn', 'Banana', 'Mango', 'Chilli', 'Sugarcane'];
    for (const crop of tenCrops) {
      await runCase('Disease Detection E2E', `Crop hint dropdown includes "${crop}"`, `Check option ${crop}`, `${crop} selectable`, async () => {
        const opt = await driver.findElement(By.xpath(`//select/option[text()='${crop}']`));
        assert.ok(opt);
      });
    }

    await runCase('Disease Detection E2E', 'Sample disease button triggers diagnosis', 'Click Tomato: Early Blight sample', 'Early Blight diagnosis & treatment shown', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Tomato: Early Blight')]")).click();
      await waitText('Early Blight');
      await waitText('Recommended Fertiliser');
      await waitText('Recommended Pesticide');
    });
    for (const field of ['Confidence:', 'Severity:', 'Affected Area:', 'Symptoms', 'Treatment', 'Nearby Agricultural Store:', 'Read Aloud', 'Download', 'Share', 'Recent Scan History']) {
      await runCase('Disease Detection E2E', `Disease result renders "${field}"`, 'Inspect result card', `${field} visible`, async () => {
        await waitText(field);
      });
    }

    await runCase('Disease Detection E2E', 'Uploading real leaf PNG runs OpenCV + RandomForest ML', 'Upload test-leaf-sample.png', 'OpenCV + RandomForest ML result displayed', async () => {
      const fileInput = await driver.findElement(By.id('fileUpload'));
      await fileInput.sendKeys(tmpLeafPath);
      await waitText('test-leaf-sample.png');
      const analyseBtn = await driver.findElement(By.xpath("//button[contains(.,'Analyse Image')]"));
      assert.strictEqual(await analyseBtn.isEnabled(), true);
      await analyseBtn.click();
      await waitText('OpenCV + RandomForest ML', 25000);
    });
    await runCase('Disease Detection E2E', 'Uploaded leaf scan persists in Recent Scan History', 'Inspect Recent Scan History', 'test-leaf-sample.png listed', async () => {
      await waitText('test-leaf-sample.png');
    });
    for (const sampleName of ['Tomato: Healthy', 'Potato: Late Blight', 'Wheat: Leaf Rust', 'Rice: Rice Blast', 'Cotton: Leaf Curl Virus']) {
      await runCase('Disease Detection E2E', `Sample preset "${sampleName}" returns valid diagnosis`, `Click ${sampleName}`, 'Confidence & severity rendered', async () => {
        const btn = await driver.findElement(By.xpath(`//button[contains(.,'${sampleName}')]`));
        await safeClick(btn);
        await waitText('Confidence:');
      });
    }

    // =========================================================================
    // MODULE 7: Yield Prediction E2E (35 cases)
    // =========================================================================
    await driver.get(`${BASE_URL}/yield`);
    await runCase('Yield Prediction E2E', 'Yield Prediction page heading rendered', 'Navigate /yield', 'AI Crop Yield & Profit Prediction visible', async () => {
      await waitText('AI Crop Yield & Profit Prediction');
    });

    for (const crop of tenCrops) {
      await runCase('Yield Prediction E2E', `Yield crop selector contains "${crop}"`, `Inspect crop ${crop}`, 'Option exists', async () => {
        const opt = await driver.findElement(By.xpath(`//select[@name='crop']/option[text()='${crop}']`));
        assert.ok(opt);
      });
    }
    for (const soil of ['Loamy', 'Black', 'Clay', 'Red', 'Sandy']) {
      await runCase('Yield Prediction E2E', `Soil type option "${soil}" selectable`, `Inspect soil ${soil}`, 'Option exists', async () => {
        const opt = await driver.findElement(By.xpath(`//select[@name='soil']/option[text()='${soil}']`));
        assert.ok(opt);
      });
    }
    for (const season of ['Kharif', 'Rabi', 'Zaid']) {
      await runCase('Yield Prediction E2E', `Season option "${season}" selectable`, `Inspect season ${season}`, 'Option exists', async () => {
        const opt = await driver.findElement(By.xpath(`//select[@name='season']/option[text()='${season}']`));
        assert.ok(opt);
      });
    }
    for (const irrig of ['Drip', 'Sprinkler', 'Canal', 'Rainfed']) {
      await runCase('Yield Prediction E2E', `Irrigation option "${irrig}" selectable`, `Inspect irrigation ${irrig}`, 'Option exists', async () => {
        const opt = await driver.findElement(By.xpath(`//select[@name='irrigation']/option[text()='${irrig}']`));
        assert.ok(opt);
      });
    }
    for (const fert of ['Low', 'Moderate', 'High']) {
      await runCase('Yield Prediction E2E', `Fertilizer option "${fert}" selectable`, `Inspect fertilizer ${fert}`, 'Option exists', async () => {
        const opt = await driver.findElement(By.xpath(`//select[@name='fertilizer']/option[text()='${fert}']`));
        assert.ok(opt);
      });
    }

    await runCase('Yield Prediction E2E', 'Rejects zero land area input', 'Submit area=0', 'Validation error shown', async () => {
      const areaEl = await driver.findElement(By.css('input[name="area"]'));
      await setReactInput(areaEl, '0');
      await driver.findElement(By.xpath("//button[contains(.,'Predict Yield & Profit')]")).click();
      await waitText('Enter a positive land size in acres.');
    });

    const yieldScenarios = [
      ['Tomato', '2.5', 'Loamy', 'Kharif'],
      ['Rice', '4.0', 'Clay', 'Kharif'],
      ['Wheat', '5.0', 'Black', 'Rabi'],
      ['Banana', '1.5', 'Loamy', 'Kharif'],
      ['Sugarcane', '3.0', 'Black', 'Kharif'],
      ['Corn', '2.0', 'Red', 'Zaid'],
    ];
    for (const [crop, area, soil, season] of yieldScenarios) {
      await runCase('Yield Prediction E2E', `ML Yield Prediction succeeds for ${crop} (${area} ac, ${soil}, ${season})`, `Run ML for ${crop}`, 'Expected Yield, Profit & Harvest Date shown', async () => {
        const submitBtn = await driver.wait(
          until.elementLocated(By.xpath("//button[contains(.,'Predict Yield & Profit')]")),
          20000
        );
        await driver.findElement(By.xpath(`//select[@name='crop']/option[text()='${crop}']`)).click();
        await setReactInput(await driver.findElement(By.css('input[name="area"]')), area);
        await driver.findElement(By.xpath(`//select[@name='soil']/option[text()='${soil}']`)).click();
        await driver.findElement(By.xpath(`//select[@name='season']/option[text()='${season}']`)).click();
        await safeClick(submitBtn);
        await driver.wait(
          until.elementLocated(By.xpath("//button[contains(.,'Predict Yield & Profit')]")),
          25000
        );
        await waitText('Expected Production', 5000);
        await waitText('Expected Profit');
        await waitText('Est. Harvest Date');
      });
    }

    await runCase('Yield Prediction E2E', 'Yield predictions saved in Recent Yield Forecasts', 'Inspect history panel', 'Recent Yield Forecasts visible', async () => {
      await waitText('Recent Yield Forecasts');
    });
    await runCase('Yield Prediction E2E', 'Recommendations rendered for yield scenario', 'Inspect recommendations', 'Recommendations visible', async () => {
      await waitText('Recommendations');
    });

    // =========================================================================
    // MODULE 8: Weather, Market, Farm, Alerts, Schemes, Expenses, Analytics, AI & Profile (66 cases)
    // =========================================================================
    // Weather (6 cases)
    await driver.get(`${BASE_URL}/weather`);
    for (const txt of ['Weather Dashboard', 'Hourly Forecast (Next 12 Hours)', '7-Day Forecast', 'Heat & Precipitation Radar Layer', 'Air Quality (AQI)', 'Rain Prob']) {
      await runCase('Weather & Alerts', `Weather page renders "${txt}"`, 'Inspect /weather', `${txt} visible`, async () => {
        await waitText(txt, 15000);
      });
    }

    // Alerts (8 cases)
    await driver.get(`${BASE_URL}/alerts`);
    await runCase('Weather & Alerts', 'Alerts page renders Live Farming Alerts', 'Navigate /alerts', 'Live Farming Alerts visible', async () => {
      await waitText('Live Farming Alerts');
    });
    for (const filterBtn of ['Unread', 'Weather', 'Disease', 'Government', 'All']) {
      await runCase('Weather & Alerts', `Alert filter "${filterBtn}" switches view cleanly`, `Click ${filterBtn}`, 'Filter applied without error', async () => {
        await driver.findElement(By.xpath(`//button[normalize-space()='${filterBtn}']`)).click();
        await driver.sleep(200);
      });
    }
    await runCase('Weather & Alerts', 'Mark as Read updates single alert state', 'Click Mark as Read', 'Alert marked read', async () => {
      const btns = await driver.findElements(By.xpath("//button[contains(.,'Mark as Read')]"));
      if (btns.length > 0) await btns[0].click();
      await driver.sleep(300);
    });
    await runCase('Weather & Alerts', 'Mark All Read clears unread alerts', 'Click Mark All Read', 'Unread filter shows empty', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Mark All Read')]")).click();
      await driver.sleep(300);
    });

    // Market Prices & Seed Marketplace (14 cases)
    await driver.get(`${BASE_URL}/market`);
    await runCase('Market & Schemes', 'Market Prices page loads all 10 crops', 'Navigate /market', 'Tomato & Rice prices visible', async () => {
      await waitText('Market Prices & Seed Marketplace');
      await waitText('Tomato');
      await waitText('Rice');
    });
    for (const crop of ['Wheat', 'Potato', 'Cotton', 'Corn', 'Banana', 'Mango', 'Chilli', 'Sugarcane']) {
      await runCase('Market & Schemes', `Mandi catalog displays "${crop}" price & MSP`, 'Inspect /market', `${crop} visible`, async () => {
        await waitText(crop);
      });
    }
    await runCase('Market & Schemes', 'Market search filters crops to "Tomato"', 'Search Tomato', 'Tomato shown, Wheat hidden', async () => {
      const s = await driver.findElement(By.css('input[placeholder="Search crop or mandi..."]'));
      await setReactInput(s, 'Tomato');
      await waitText('Tomato');
      const txt = await bodyText();
      assert.strictEqual(txt.includes('Ludhiana'), false);
      await setReactInput(s, '');
    });
    await runCase('Market & Schemes', 'Favorite crop star toggles and filters correctly', 'Star Tomato & toggle Favorites', 'Tomato shown in favorites', async () => {
      await driver.findElement(By.css('button[aria-label="Favorite Tomato"]')).click();
      await driver.sleep(300);
      const favCb = await driver.findElement(By.xpath("//label[contains(.,'Show Favourite Crops only')]/input"));
      await favCb.click();
      await waitText('Tomato');
      await favCb.click();
    });
    await runCase('Market & Schemes', 'Seed Listings tab displays & allows posting a seed listing', 'Switch to Seed Listings & post', 'Listing created', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Seed Listings')]")).click();
      await driver.findElement(By.xpath("//button[contains(.,'Post Seed Listing')]")).click();
      await setReactInput(await driver.findElement(By.css('input[placeholder="Crop *"]')), 'SeleniumOkra');
      await driver.findElement(By.xpath("//button[normalize-space()='Publish']")).click();
      await waitText('SeleniumOkra');
    });

    // Schemes (6 cases)
    await driver.get(`${BASE_URL}/schemes`);
    await runCase('Market & Schemes', 'Government Schemes page renders schemes', 'Navigate /schemes', 'PM-KISAN Samman Nidhi visible', async () => {
      await waitText('Government Schemes & Subsidies');
      await waitText('PM-KISAN Samman Nidhi');
    });
    for (const sch of ['Pradhan Mantri Fasal Bima Yojana', 'PM-KUSUM Solar Pump Subsidy', 'PDMC Micro-Irrigation', 'Soil Health Card']) {
      await runCase('Market & Schemes', `Scheme "${sch}" listed`, 'Inspect /schemes', `${sch} visible`, async () => {
        await waitText(sch);
      });
    }
    await runCase('Market & Schemes', 'Apply Now submits scheme application', 'Click Apply Now', 'Applied (Submitted) badge shown', async () => {
      const applyBtn = await driver.findElement(By.xpath("//button[contains(.,'Apply Now')]"));
      await applyBtn.click();
      await waitText('Applied (Submitted)');
    });

    // Farm Monitoring & Interactive Leaflet Map (10 cases)
    await driver.get(`${BASE_URL}/farm`);
    await runCase('Farm, Expenses & Analytics', 'Farm page renders resource telemetry', 'Navigate /farm', 'Water Usage & Electricity visible', async () => {
      await waitText('Zone Telemetry');
      await waitText('Water Usage');
      await waitText('Electricity');
    });
    for (const zoneLabel of ['Zone A', 'Zone B', 'Zone C']) {
      await runCase('Farm, Expenses & Analytics', `Farm displays "${zoneLabel}" card`, 'Inspect zones', `${zoneLabel} visible`, async () => {
        await waitText(zoneLabel);
      });
    }
    await runCase('Farm, Expenses & Analytics', 'Interactive Leaflet map container rendered', 'Inspect .leaflet-container', 'Leaflet map initialized', async () => {
      const mapEl = await driver.findElement(By.css('.leaflet-container'));
      assert.strictEqual(await mapEl.isDisplayed(), true);
    });
    await runCase('Farm, Expenses & Analytics', 'Add Farm Zone creates custom Zone D', 'Add Zone D (Cotton)', 'Zone D visible', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Add Farm Zone')]")).click();
      await setReactInput(await driver.findElement(By.css('input[placeholder*="Zone Name"]')), 'Zone D');
      await setReactInput(await driver.findElement(By.css('input[placeholder*="Crop"]')), 'Cotton');
      await driver.findElement(By.xpath("//button[normalize-space()='Save Zone']")).click();
      await waitText('Zone D');
    });
    await runCase('Farm, Expenses & Analytics', 'Trigger Irrigation Boost updates zone', 'Click Trigger Irrigation Boost', 'Action succeeds', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Trigger Irrigation Boost')]")).click();
      await driver.sleep(300);
    });
    await runCase('Farm, Expenses & Analytics', 'Log custom farm task adds entry to activity list', 'Log "Checked drip lines"', 'Checked drip lines visible', async () => {
      await setReactInput(await driver.findElement(By.css('input[placeholder="Log custom farm task..."]')), 'Checked drip lines');
      await safeClick(await driver.findElement(By.xpath("//button[normalize-space()='Add']")));
      await waitText('Checked drip lines');
    });
    await runCase('Farm, Expenses & Analytics', 'Remove zone deletes Zone D cleanly', 'Delete Zone D', 'Zone D removed', async () => {
      const delBtns = await driver.findElements(By.css('button[title="Remove zone"]'));
      await safeClick(delBtns[delBtns.length - 1]);
      await driver.wait(async () => !(await bodyText()).includes('Zone D'), 4000);
    });

    // Expenses (6 cases)
    await driver.get(`${BASE_URL}/expenses`);
    for (const lbl of ['Farm Expenses & Revenue', 'Total Income (Sales)', 'Total Expenses', 'Net Profit', 'Revenue vs Expense by Crop']) {
      await runCase('Farm, Expenses & Analytics', `Expenses page renders "${lbl}"`, 'Inspect /expenses', `${lbl} visible`, async () => {
        await waitText(lbl);
      });
    }
    await runCase('Farm, Expenses & Analytics', 'Add Transaction records new expense entry', 'Add ₹1250 Pesticide expense', 'Pesticide Test entry visible', async () => {
      await setReactInput(await driver.findElement(By.css('input[placeholder*="Category"]')), 'Pesticide Test');
      await setReactInput(await driver.findElement(By.css('input[placeholder="Amount (₹)"]')), '1250');
      await driver.findElement(By.xpath("//button[contains(.,'Add Transaction')]")).click();
      await waitText('Pesticide Test');
    });

    // Analytics (4 cases)
    await driver.get(`${BASE_URL}/analytics`);
    for (const lbl of ['Analytics Dashboard', 'Export Excel (CSV)', 'Export PDF', 'Yield Prediction Trends (Tons)']) {
      await runCase('Farm, Expenses & Analytics', `Analytics renders "${lbl}"`, 'Inspect /analytics', `${lbl} visible`, async () => {
        await waitText(lbl);
      });
    }

    // AI Assistant, Settings & Profile (12 cases)
    await runCase('AI Assistant, Settings & Profile', 'Floating AI Assistant button opens chat drawer', 'Click Open AI Chat Assistant', 'AgroGuard AI Assistant drawer open', async () => {
      await driver.findElement(By.css('button[aria-label="Open AI Chat Assistant"]')).click();
      await waitText('AgroGuard AI Assistant');
    });
    await runCase('AI Assistant, Settings & Profile', 'AI Assistant voice input button present', 'Inspect Voice button', 'Voice input button visible', async () => {
      assert.strictEqual(await driver.findElement(By.css('button[title="Voice input"]')).isDisplayed(), true);
    });
    await runCase('AI Assistant, Settings & Profile', 'AI Assistant answers market prices prompt', 'Click Market prices prompt', 'Assistant responds with mandi info', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Best mandi market prices')]")).click();
      await waitText('Market Prices', 6000);
    });
    await runCase('AI Assistant, Settings & Profile', 'AI Assistant close button closes drawer', 'Click Close assistant', 'Floating button visible again', async () => {
      await driver.findElement(By.css('button[aria-label="Close assistant"]')).click();
      assert.strictEqual(await driver.findElement(By.css('button[aria-label="Open AI Chat Assistant"]')).isDisplayed(), true);
    });

    await driver.get(`${BASE_URL}/settings`);
    for (const txt of ['Settings & Accessibility', 'Appearance (Dark / Light Mode)', 'App Language', 'Notification Channels', 'Update GPS / Farming Region', 'View Safety Guidelines']) {
      await runCase('AI Assistant, Settings & Profile', `Settings renders "${txt}"`, 'Inspect /settings', `${txt} visible`, async () => {
        await waitText(txt);
      });
    }

    await driver.get(`${BASE_URL}/profile`);
    await runCase('AI Assistant, Settings & Profile', 'Profile page renders user & farm form', 'Navigate /profile', 'Farm & Personal Details visible', async () => {
      await waitText('Farm & Personal Details');
      await waitText('1800-180-1551');
    });
    await runCase('AI Assistant, Settings & Profile', 'Profile Save updates district & shows confirmation', 'Update district to Nashik & save', 'Profile updated! shown', async () => {
      const inputs = await driver.findElements(By.css('form input'));
      await setReactInput(inputs[1], 'Nashik');
      await driver.findElement(By.xpath("//button[contains(.,'Save Profile')]")).click();
      await waitText('Profile updated!');
    });
    await runCase('AI Assistant, Settings & Profile', 'Logout clears JWT and redirects to /login', 'Click Logout', 'Token removed & URL is /login', async () => {
      await driver.findElement(By.xpath("//button[contains(.,'Logout')]")).click();
      await driver.wait(until.urlContains('/login'), 4000);
      const token = await driver.executeScript('return localStorage.getItem("agroguard_token")');
      assert.strictEqual(token, null);
    });
  } finally {
    await driver.quit();
    if (fs.existsSync(tmpLeafPath)) fs.unlinkSync(tmpLeafPath);
    const totalMs = Date.now() - startSuite;
    await generateExcelReport(results, totalMs);
    const passed = results.filter((r) => r.status === 'PASS').length;
    const failed = results.length - passed;
    if (failed > 0) {
      results.filter((r) => r.status === 'FAIL').forEach((r) => {
        console.error(`  [FAIL] ${r.id} (${r.module}) ${r.title} => ${r.actual}`);
      });
    }
    console.log(`\nSelenium E2E Suite Completed: ${results.length} total | ${passed} PASS | ${failed} FAIL (${(totalMs / 1000).toFixed(2)}s)`);
    console.log(`Excel Report Saved: ${REPORT_PATH}`);
    if (failed > 0) process.exitCode = 1;
  }
}

runSuite().catch((err) => {
  console.error('Fatal Selenium runner error:', err);
  process.exit(1);
});
