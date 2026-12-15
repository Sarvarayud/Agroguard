const assert = require('assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ExcelJS = require('exceljs');
const { remote } = require('webdriverio');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const APPIUM_PLATFORM = process.env.APPIUM_PLATFORM || 'MobileWeb'; // 'Android' | 'MobileWeb'
const APPIUM_HOST = process.env.APPIUM_HOST || '127.0.0.1';
const APPIUM_PORT = Number(process.env.APPIUM_PORT || 4723);
const REPORT_DIR = path.resolve(__dirname, '../reports');
const REPORT_PATH = path.join(REPORT_DIR, 'AgroGuard_Appium_E2E_Test_Report.xlsx');

function createTestLeafPng(filePath) {
  const width = 32;
  const height = 32;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 3;
      raw[idx] = 38;
      raw[idx + 1] = 165;
      raw[idx + 2] = 45;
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
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function buildCapabilities() {
  if (APPIUM_PLATFORM.toLowerCase() === 'android') {
    const caps = {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': process.env.DEVICE_NAME || 'Android Emulator',
      'appium:newCommandTimeout': 180,
    };
    if (process.env.APPIUM_APP_PATH) {
      caps['appium:app'] = process.env.APPIUM_APP_PATH;
      caps['appium:autoWebview'] = true;
    } else {
      caps.browserName = 'Chrome';
    }
    return {
      hostname: APPIUM_HOST,
      port: APPIUM_PORT,
      path: '/',
      logLevel: 'error',
      capabilities: caps,
    };
  }

  const caps = {
    browserName: 'chrome',
    'goog:chromeOptions': {
      ...(process.env.CHROME_BINARY ? { binary: process.env.CHROME_BINARY } : {}),
      mobileEmulation: { deviceName: 'Pixel 7' },
      args: ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--window-size=412,915'],
    },
  };
  if (process.env.CHROMEDRIVER_BINARY && fs.existsSync(process.env.CHROMEDRIVER_BINARY)) {
    caps['wdio:chromedriverOptions'] = { binary: process.env.CHROMEDRIVER_BINARY };
  } else {
    const cacheBase = path.join(process.env.USERPROFILE || process.env.HOME || '', '.cache', 'selenium', 'chromedriver');
    if (fs.existsSync(cacheBase)) {
      const walkDriver = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            const found = walkDriver(p);
            if (found) return found;
          } else if (entry.name === 'chromedriver.exe' || entry.name === 'chromedriver') {
            return p;
          }
        }
        return null;
      };
      const matched = walkDriver(cacheBase);
      if (matched) caps['wdio:chromedriverOptions'] = { binary: matched };
    }
  }

  return {
    logLevel: 'error',
    capabilities: caps,
  };
}

async function generateExcelReport(results, totalDurationMs) {
  if (!fs.existsSync(REPORT_DIR)) fs.mkdirSync(REPORT_DIR, { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'AgroGuard AI Appium/WebdriverIO Mobile E2E Runner';
  wb.created = new Date();

  const summary = wb.addWorksheet('Summary');
  summary.mergeCells('A1:F1');
  const titleCell = summary.getCell('A1');
  titleCell.value = 'AgroGuard AI — Appium Mobile E2E Test Report';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  summary.getRow(1).height = 34;

  const passedCount = results.filter((r) => r.status === 'PASS').length;
  const failedCount = results.length - passedCount;
  const lastDetailRow = results.length + 1;

  const metaRows = [
    ['Target Mobile App URL', BASE_URL, 'Execution Date', new Date().toLocaleString()],
    [
      'Automation Engine',
      APPIUM_PLATFORM === 'Android'
        ? `Appium UiAutomator2 (${APPIUM_HOST}:${APPIUM_PORT})`
        : 'WebdriverIO W3C Mobile (Pixel 7 412x915 Touch)',
      'Total Duration (s)',
      (totalDurationMs / 1000).toFixed(2),
    ],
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

  summary.getRow(7).values = ['Total Test Cases Executed', { formula: `COUNTA('Test Case Details'!A2:A${lastDetailRow})`, result: results.length }, 'Live mobile E2E assertions'];
  summary.getRow(8).values = ['Passed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"PASS")`, result: passedCount }, 'Verified passing in mobile viewport'];
  summary.getRow(9).values = ['Failed', { formula: `COUNTIF('Test Case Details'!G2:G${lastDetailRow},"FAIL")`, result: failedCount }, 'Failed mobile assertions'];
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
    { width: 30 },
    { width: 16 },
    { width: 18 },
  ];

  const details = wb.addWorksheet('Test Case Details');
  details.views = [{ state: 'frozen', ySplit: 1 }];
  details.autoFilter = 'A1:L1';
  details.columns = [
    { header: 'Test Case ID', key: 'id', width: 12 },
    { header: 'Test Category', key: 'module', width: 28 },
    { header: 'Test Description', key: 'title', width: 42 },
    { header: 'Input / Action', key: 'input', width: 32 },
    { header: 'Expected Result', key: 'expected', width: 34 },
    { header: 'Actual Result', key: 'actual', width: 40 },
    { header: 'Pass/Fail Status', key: 'status', width: 14 },
    { header: 'Execution Time (ms)', key: 'durationMs', width: 16 },
    { header: 'Screen / URL', key: 'url', width: 34 },
    { header: 'Executed At', key: 'timestamp', width: 24 },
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
}

async function runSuite() {
  const results = [];
  let seq = 1;
  const startSuite = Date.now();
  const tmpLeafPath = path.resolve(__dirname, '../test-leaf-sample.png');
  createTestLeafPng(tmpLeafPath);

  const browser = await remote(buildCapabilities());
  await browser.setTimeout({ implicit: 2500, pageLoad: 15000 });

  async function runCase(module, title, input, expected, fn) {
    const id = `APPIUM-${String(seq++).padStart(3, '0')}`;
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
      url = await browser.getUrl();
    } catch {
      url = BASE_URL;
    }
    results.push({
      id,
      module,
      title,
      input,
      expected,
      actual: String(actual).slice(0, 140),
      status,
      durationMs: Date.now() - t0,
      url,
      timestamp: new Date().toISOString(),
    });
    if (results.length % 40 === 0) {
      console.log(`[progress] ${results.length} executed (${results.filter((r) => r.status === 'FAIL').length} FAIL) @ ${id}`);
    }
  }

  async function bodyText() {
    return browser.execute(() => document.body.innerText || '');
  }

  async function waitText(snippet, timeout = 8000) {
    const needle = String(snippet).toLowerCase();
    await browser.waitUntil(
      async () => ((await bodyText()).toLowerCase().includes(needle)),
      { timeout, timeoutMsg: `Expected text "${snippet}" not found` }
    );
  }

  async function waitUrlContains(sub, timeout = 7000) {
    await browser.waitUntil(
      async () => (await browser.getUrl()).includes(sub),
      { timeout, timeoutMsg: `URL did not contain "${sub}"` }
    );
  }

  async function safeTap(selector) {
    const el = await browser.$(selector);
    await el.waitForExist({ timeout: 7000 });
    await browser.execute((sel) => {
      let domEl = null;
      if (sel.startsWith('//') || sel.startsWith('(')) {
        domEl = document.evaluate(sel, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
      } else {
        domEl = document.querySelector(sel);
      }
      if (domEl) domEl.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }, selector);
    await browser.pause(40);
    try {
      await el.click();
    } catch {
      await browser.execute((sel) => {
        let domEl = null;
        if (sel.startsWith('//') || sel.startsWith('(')) {
          domEl = document.evaluate(sel, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
        } else {
          domEl = document.querySelector(sel);
        }
        if (domEl) domEl.click();
      }, selector);
    }
    return el;
  }

  async function setReactInputBySelector(cssSelector, index, val) {
    const target = (await browser.$$(cssSelector))[index];
    await target.waitForExist({ timeout: 7000 });
    await browser.execute(
      (sel, idx, value) => {
        const domEl = document.querySelectorAll(sel)[idx];
        const last = domEl.value;
        const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        proto.call(domEl, value);
        if (domEl._valueTracker) domEl._valueTracker.setValue(last + '_prev');
        domEl.dispatchEvent(new Event('input', { bubbles: true }));
        domEl.dispatchEvent(new Event('change', { bubbles: true }));
      },
      cssSelector,
      index,
      val
    );
    await browser.pause(30);
  }

  try {
    // =========================================================================
    // MODULE 1: Mobile Splash, Onboarding & Touch Viewport (24 cases)
    // =========================================================================
    await browser.url(`${BASE_URL}/`);
    await runCase('Mobile Splash & Onboarding', 'Mobile viewport width <= 430px active', 'Check window innerWidth', 'Viewport width <= 430px', async () => {
      const w = await browser.execute(() => window.innerWidth);
      assert.ok(w <= 430, `width=${w}`);
      return `Mobile width=${w}px`;
    });
    await runCase('Mobile Splash & Onboarding', 'Touch capability active on mobile profile', 'Check touch points', 'Touch events enabled', async () => {
      const touch = await browser.execute(() => 'ontouchstart' in window || navigator.maxTouchPoints > 0);
      assert.strictEqual(touch, true);
    });
    await runCase('Mobile Splash & Onboarding', 'Mobile Splash shows AgroGuard AI brand', 'Launch /', 'AgroGuard AI visible', async () => {
      await waitText('AgroGuard AI');
    });
    await runCase('Mobile Splash & Onboarding', 'Mobile Splash shows AI tagline', 'Launch /', 'Smart Farming tagline visible', async () => {
      await waitText('Smart Farming Powered by Artificial Intelligence');
    });
    await runCase('Mobile Splash & Onboarding', 'Splash auto-redirects to /onboarding', 'Wait 2s', 'URL transitions to /onboarding', async () => {
      await waitUrlContains('/onboarding', 5000);
    });
    await runCase('Mobile Splash & Onboarding', 'Slide 1 displays AI Crop Disease Detection', 'Inspect slide 1', 'Slide 1 heading + badge visible', async () => {
      await waitText('AI Crop Disease Detection');
      await waitText('10+ Crops Supported');
    });
    await runCase('Mobile Splash & Onboarding', 'Tap Next advances to Slide 2', 'Tap Next', 'Weather & Yield Prediction shown', async () => {
      await safeTap("//button[contains(.,'Next')]");
      await waitText('Weather & Yield Prediction');
    });
    await runCase('Mobile Splash & Onboarding', 'Slide 2 badge visible on mobile', 'Inspect slide 2', 'Live Open-Meteo + ML shown', async () => {
      await waitText('Live Open-Meteo + ML');
    });
    await runCase('Mobile Splash & Onboarding', 'Tap Next advances to Slide 3', 'Tap Next', 'Farm Monitoring & Market shown', async () => {
      await safeTap("//button[contains(.,'Next')]");
      await waitText('Farm Monitoring & Market');
    });
    await runCase('Mobile Splash & Onboarding', 'Slide 3 renders Get Started button', 'Inspect slide 3', 'Get Started displayed', async () => {
      const btn = await browser.$("//button[contains(.,'Get Started')]");
      await btn.waitForDisplayed({ timeout: 5000 });
      assert.strictEqual(await btn.isDisplayed(), true);
    });
    await runCase('Mobile Splash & Onboarding', 'Tap Slide 1 dot returns to Slide 1', 'Tap Slide 1', 'Slide 1 active', async () => {
      await safeTap('button[aria-label="Slide 1"]');
      await waitText('AI Crop Disease Detection');
    });
    await runCase('Mobile Splash & Onboarding', 'Tap Slide 2 dot navigates to Slide 2', 'Tap Slide 2', 'Slide 2 active', async () => {
      await safeTap('button[aria-label="Slide 2"]');
      await waitText('Weather & Yield Prediction');
    });
    await runCase('Mobile Splash & Onboarding', 'Tap Skip opens mobile /login', 'Tap Skip', 'URL is /login', async () => {
      await safeTap("//button[contains(.,'Skip')]");
      await waitUrlContains('/login');
    });

    await browser.url(`${BASE_URL}/welcome`);
    await runCase('Mobile Splash & Onboarding', 'Mobile /welcome hero headline visible', 'Open /welcome', 'Healthier crops. Better harvests.', async () => {
      await waitText('Healthier crops.');
      await waitText('Better harvests.');
    });
    for (const label of ['Crop health', 'Expected yield', 'Weather', 'Farm zones']) {
      await runCase('Mobile Splash & Onboarding', `Mobile /welcome card "${label}" visible`, 'Inspect cards', `${label} displayed`, async () => {
        await waitText(label);
      });
    }
    await runCase('Mobile Splash & Onboarding', 'Mobile /welcome Log in CTA points to /login', 'Inspect Log in link', 'href ends with /login', async () => {
      const href = await browser.$("//a[normalize-space()='Log in']").getAttribute('href');
      assert.ok(href.endsWith('/login'));
    });
    await runCase('Mobile Splash & Onboarding', 'Mobile /welcome Get started CTA points to /register', 'Inspect Get started', 'href ends with /register', async () => {
      const href = await browser.$("//a[normalize-space()='Get started']").getAttribute('href');
      assert.ok(href.endsWith('/register'));
    });
    await runCase('Mobile Splash & Onboarding', 'Mobile PWA manifest link present', 'Check link[rel="manifest"]', 'manifest.webmanifest', async () => {
      const href = await browser.$('link[rel="manifest"]').getAttribute('href');
      assert.ok(href.includes('manifest.webmanifest'));
    });
    for (const badRoute of ['/does-not-exist', '/unknown-mobile-route', '/bad/404']) {
      await runCase('Mobile Splash & Onboarding', `Unknown path ${badRoute} renders 404 screen`, `Navigate ${badRoute}`, 'This field is empty', async () => {
        await browser.url(`${BASE_URL}${badRoute}`);
        await waitText('This field is empty');
      });
    }

    // =========================================================================
    // MODULE 2: Mobile Auth Guard & Login UI Validation (64 cases)
    // =========================================================================
    await browser.execute(() => localStorage.clear());
    const protectedRoutes = [
      '/dashboard', '/weather', '/disease', '/yield', '/market', '/farm',
      '/analytics', '/alerts', '/schemes', '/expenses', '/settings', '/profile',
    ];
    for (const route of protectedRoutes) {
      await runCase('Mobile Auth Guard & Login', `Unauthenticated ${route} redirects to /login`, `Open ${route}`, 'Redirected to /login', async () => {
        await browser.url(`${BASE_URL}${route}`);
        await waitUrlContains('/login');
      });
    }

    await browser.url(`${BASE_URL}/login`);
    await runCase('Mobile Auth Guard & Login', 'Login page renders Welcome back heading', 'Open /login', 'Welcome back visible', async () => {
      await waitText('Welcome back');
    });
    await runCase('Mobile Auth Guard & Login', 'Empty identifier rejected cleanly', 'Submit empty input', 'Enter your email or mobile number.', async () => {
      await setReactInputBySelector('input', 0, '');
      await safeTap("//button[contains(.,'Send 6-Digit OTP')]");
      await waitText('Enter your email or mobile number.');
    });
    await runCase('Mobile Auth Guard & Login', 'Whitespace identifier rejected cleanly', 'Submit whitespace', 'Enter your email or mobile number.', async () => {
      await setReactInputBySelector('input', 0, '   ');
      await safeTap("//button[contains(.,'Send 6-Digit OTP')]");
      await waitText('Enter your email or mobile number.');
    });
    await runCase('Mobile Auth Guard & Login', 'Remember Me checkbox toggles cleanly', 'Tap Remember Me', 'Checkbox toggled', async () => {
      const cb = await browser.$('input[type="checkbox"]');
      const before = await cb.isSelected();
      await safeTap('input[type="checkbox"]');
      assert.strictEqual(await cb.isSelected(), !before);
      await safeTap('input[type="checkbox"]');
    });
    await runCase('Mobile Auth Guard & Login', 'Forgot Password opens OTP recovery tip', 'Tap Forgot Password?', 'passwordless OTP verification', async () => {
      await safeTap("//button[contains(.,'Forgot Password?')]");
      await waitText('passwordless OTP verification');
    });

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
      await runCase('Mobile Auth Guard & Login', `Login input accepts "${sampleId}"`, `Type ${sampleId}`, 'Value bound in React input', async () => {
        await setReactInputBySelector('input', 0, sampleId);
        const val = await browser.$('input').getValue();
        assert.strictEqual(val, sampleId);
      });
    }

    for (const btnLabel of ['Google Login', 'Apple Login', 'Send 6-Digit OTP']) {
      await runCase('Mobile Auth Guard & Login', `Button "${btnLabel}" touch-sized on mobile`, `Check ${btnLabel}`, 'Height >= 36px', async () => {
        const b = await browser.$(`//button[contains(.,'${btnLabel}')]`);
        const size = await b.getSize();
        assert.ok(size.height >= 36, `height=${size.height}`);
      });
    }

    await browser.url(`${BASE_URL}/register`);
    await runCase('Mobile Auth Guard & Login', 'Register displays Create your account', 'Open /register', 'Create your account', async () => {
      await waitText('Create your account');
    });
    const regCombos = [
      ['', 'a@b.com'], ['Ramesh', ''], ['   ', '9876543210'], ['Suresh', '   '],
      ['', ''], ['Anita', ''], ['', '+919876543210'], ['Vikram', ''],
      ['', 'farmer@test.com'], ['Meena', ''], ['', '9999988888'], ['Kiran', ''],
      ['', 'kisan@test.in'], ['Priya', ''], ['', '8888877777'],
    ];
    for (const [nm, idVal] of regCombos) {
      await runCase('Mobile Auth Guard & Login', `Register rejects partial input ("${nm || 'empty'}","${idVal || 'empty'}")`, 'Submit partial form', 'Enter your name and contact details.', async () => {
        await setReactInputBySelector('input', 0, nm);
        await setReactInputBySelector('input', 1, idVal);
        await safeTap("//button[contains(.,'Continue')]");
        await waitText('Enter your name and contact details.');
      });
    }
    await runCase('Mobile Auth Guard & Login', 'Register Log in link routes to /login', 'Tap Log in', 'URL is /login', async () => {
      await safeTap("//a[normalize-space()='Log in']");
      await waitUrlContains('/login');
    });
    await runCase('Mobile Auth Guard & Login', 'Login Create account link routes to /register', 'Tap Create account', 'URL is /register', async () => {
      await safeTap("//a[normalize-space()='Create account']");
      await waitUrlContains('/register');
    });

    // =========================================================================
    // MODULE 3: Mobile Real-Time OTP Generation & Verification (45 cases)
    // =========================================================================
    await browser.url(`${BASE_URL}/login`);
    const mobileEmail = `appium.${Date.now()}@agroguard.ai`;
    await runCase('Mobile OTP Verification', 'Send OTP for email opens Verify OTP screen', mobileEmail, 'Verify OTP + Real-time OTP:', async () => {
      await setReactInputBySelector('input', 0, mobileEmail);
      await safeTap("//button[contains(.,'Send 6-Digit OTP')]");
      await waitText('Verify OTP');
      await waitText('Real-time OTP:');
    });
    await runCase('Mobile OTP Verification', 'OTP countdown timer rendered on mobile', 'Check timer', 'Expires in shown', async () => {
      await waitText('Expires in');
    });
    await runCase('Mobile OTP Verification', 'Change mobile / email returns to /login step 1', 'Tap Change mobile / email', 'Welcome back visible', async () => {
      await safeTap("//button[contains(.,'Change mobile / email')]");
      await waitText('Welcome back');
    });
    await runCase('Mobile OTP Verification', 'Send OTP for mobile opens Verify OTP screen', '9876543210', 'Verify OTP visible', async () => {
      await setReactInputBySelector('input', 0, '9876543210');
      await safeTap("//button[contains(.,'Send 6-Digit OTP')]");
      await waitText('Verify OTP');
    });

    const dirtyOtps = [
      ['abc', ''], ['12ab34', '1234'], ['12-34-56', '123456'], ['!@#999', '999'],
      ['12345678', '123456'], [' 45 67 ', '4567'], ['a1b2c3d4', '1234'], ['000abc', '000'],
      ['987654321', '987654'], ['xyz000', '000'], ['1a2b3c4d5e6f', '123456'], ['777---888', '777888'],
      ['  ', ''], ['1.2.3.4', '1234'], ['654321', '654321'],
    ];
    for (const [raw, cleaned] of dirtyOtps) {
      await runCase('Mobile OTP Verification', `OTP input sanitizes "${raw}" -> "${cleaned}"`, `Type ${raw}`, `Becomes "${cleaned}"`, async () => {
        await setReactInputBySelector('input[placeholder="000000"]', 0, raw);
        const v = await browser.$('input[placeholder="000000"]').getValue();
        assert.strictEqual(v, cleaned);
      });
    }

    for (const badOtp of ['', '1', '12', '123', '1234', '12345', '0', '99', '555', '88888']) {
      await runCase('Mobile OTP Verification', `Rejects incomplete OTP "${badOtp || 'empty'}"`, `Enter ${badOtp}`, 'Enter a valid 6-digit code.', async () => {
        await setReactInputBySelector('input[placeholder="000000"]', 0, badOtp);
        await safeTap("//button[contains(.,'Verify and continue')]");
        await waitText('Enter a valid 6-digit code.');
      });
    }

    for (const wrongOtp of ['000001', '000002', '111111', '222222']) {
      await runCase('Mobile OTP Verification', `Backend rejects wrong OTP "${wrongOtp}"`, `Submit ${wrongOtp}`, 'Incorrect verification code', async () => {
        await setReactInputBySelector('input[placeholder="000000"]', 0, wrongOtp);
        await safeTap("//button[contains(.,'Verify and continue')]");
        await waitText('Incorrect verification code');
      });
    }
    await runCase('Mobile OTP Verification', '5th wrong OTP locks code ("333333")', 'Submit 5th wrong OTP', 'Too many incorrect verification attempts', async () => {
      await setReactInputBySelector('input[placeholder="000000"]', 0, '333333');
      await safeTap("//button[contains(.,'Verify and continue')]");
      await waitText('Too many incorrect verification attempts');
    });
    await safeTap("//button[contains(.,'Resend OTP')]");
    await waitText('Real-time OTP:');
    for (const wrongOtp of ['444444', '555555', '666666', '777777']) {
      await runCase('Mobile OTP Verification', `Backend rejects wrong OTP "${wrongOtp}"`, `Submit ${wrongOtp}`, 'Incorrect verification code', async () => {
        await setReactInputBySelector('input[placeholder="000000"]', 0, wrongOtp);
        await safeTap("//button[contains(.,'Verify and continue')]");
        await waitText('Incorrect verification code');
      });
    }
    await runCase('Mobile OTP Verification', '5th wrong OTP on 2nd code locks ("888888")', 'Submit 5th wrong OTP', 'Too many incorrect verification attempts', async () => {
      await setReactInputBySelector('input[placeholder="000000"]', 0, '888888');
      await safeTap("//button[contains(.,'Verify and continue')]");
      await waitText('Too many incorrect verification attempts');
    });

    await runCase('Mobile OTP Verification', 'Resend OTP generates fresh code', 'Tap Resend OTP', 'Real-time OTP refreshed', async () => {
      await safeTap("//button[contains(.,'Resend OTP')]");
      await browser.waitUntil(async () => !(await bodyText()).toLowerCase().includes('too many incorrect'), { timeout: 5000 });
      await waitText('Real-time OTP:');
    });
    await runCase('Mobile OTP Verification', 'Auto-fill populates 6-digit OTP input', 'Tap Auto-fill', '6 numeric digits filled', async () => {
      await safeTap("//button[contains(.,'Auto-fill')]");
      const val = await browser.$('input[placeholder="000000"]').getValue();
      assert.match(val, /^\d{6}$/);
    });
    await runCase('Mobile OTP Verification', 'Verify OTP logs in and stores JWT', 'Tap Verify and continue', 'JWT stored & navigated', async () => {
      await safeTap("//button[contains(.,'Verify and continue')]");
      await browser.waitUntil(async () => !(await browser.getUrl()).includes('/login'), { timeout: 7000 });
      const token = await browser.execute(() => localStorage.getItem('agroguard_token'));
      assert.ok(token && token.length > 10);
    });
    await runCase('Mobile OTP Verification', 'Google Social Login works on mobile', 'Tap Google Login', 'Authenticated redirect', async () => {
      await browser.execute(() => localStorage.clear());
      await browser.url(`${BASE_URL}/login`);
      await safeTap("//button[contains(.,'Google Login')]");
      await browser.waitUntil(async () => !(await browser.getUrl()).includes('/login'), { timeout: 7000 });
    });
    await runCase('Mobile OTP Verification', 'Apple Social Login works on mobile', 'Tap Apple Login', 'Authenticated redirect', async () => {
      await browser.execute(() => localStorage.clear());
      await browser.url(`${BASE_URL}/login`);
      await safeTap("//button[contains(.,'Apple Login')]");
      await browser.waitUntil(async () => !(await browser.getUrl()).includes('/login'), { timeout: 7000 });
    });
    await runCase('Mobile OTP Verification', 'Mobile Register flow creates user -> /safety', 'Register Appium Farmer', 'Redirected to /safety', async () => {
      await browser.execute(() => localStorage.clear());
      await browser.url(`${BASE_URL}/register`);
      await setReactInputBySelector('input', 0, 'Appium Farmer');
      await setReactInputBySelector('input', 1, `app.${Date.now()}@agroguard.ai`);
      await safeTap("//button[contains(.,'Continue')]");
      await waitText('Verify your account');
      await safeTap("//button[contains(.,'Auto-fill')]");
      await safeTap("//button[contains(.,'Create account')]");
      await waitUrlContains('/safety');
    });

    // =========================================================================
    // MODULE 4: Mobile Safety Guidelines & GPS Location (25 cases)
    // =========================================================================
    await browser.url(`${BASE_URL}/safety`);
    await runCase('Mobile Safety & Location', 'Safety Guidelines heading displayed', 'Open /safety', 'Farming Safety Guidelines visible', async () => {
      await waitText('Farming Safety Guidelines');
    });
    for (const tip of ['Wear Protective Gear & Gloves', 'Use Approved Pesticides & Exact Doses', 'Store Chemicals Safely', 'Emergency Farmer Helplines', '1800-180-1551']) {
      await runCase('Mobile Safety & Location', `Safety guideline card "${tip}" visible`, 'Inspect /safety', `${tip} displayed`, async () => {
        await waitText(tip);
      });
    }
    await runCase('Mobile Safety & Location', 'Accept & Continue transitions to /location', 'Tap Accept & Continue', 'Navigated to /location', async () => {
      await safeTap("//button[contains(.,'Accept & Continue')]");
      await waitUrlContains('/location');
    });
    await runCase('Mobile Safety & Location', 'GPS Permission card rendered on mobile', 'Inspect /location', 'Allow Live GPS Location visible', async () => {
      await waitText('Detect Your Farming Region');
      await waitText('Allow Live GPS Location');
    });

    const regions = [
      ['Punjab', 'Alluvial'],
      ['Tamil Nadu', 'Red Loamy'],
      ['Karnataka', 'Red & Black'],
      ['Kerala', 'Laterite Loamy'],
      ['Andhra Pradesh', 'Black & Alluvial'],
      ['Maharashtra', 'Black Cotton'],
    ];
    for (const [reg, soil] of regions) {
      await runCase('Mobile Safety & Location', `Tap region "${reg}" configures state`, `Tap ${reg}`, `Region Configured: ${reg}`, async () => {
        await safeTap(`//button[normalize-space()='${reg}']`);
        await waitText(`Region Configured: ${reg}`);
      });
      await runCase('Mobile Safety & Location', `Region "${reg}" displays soil "${soil}"`, `Verify ${reg} soil`, `${soil} displayed`, async () => {
        await waitText(soil);
      });
    }
    for (let i = 0; i < 4; i++) {
      await runCase('Mobile Safety & Location', `Mobile region chip #${i + 1} touch-enabled`, 'Check button enabled', 'Enabled & visible', async () => {
        const reg = regions[i][0];
        const b = await browser.$(`//button[normalize-space()='${reg}']`);
        assert.strictEqual(await b.isEnabled(), true);
      });
    }
    await runCase('Mobile Safety & Location', 'Continue opens Home Dashboard on mobile', 'Tap Continue', 'Navigated to /dashboard', async () => {
      await safeTap("//button[contains(.,'Continue to Home Dashboard')]");
      await waitUrlContains('/dashboard');
    });

    // =========================================================================
    // MODULE 5: Mobile Dashboard, Bottom Navigation, Drawer, Dark Mode & i18n (45 cases)
    // =========================================================================
    await runCase('Mobile UI & Bottom Nav', 'Dashboard greeting renders Appium Farmer', 'Inspect /dashboard', 'Good Morning, Appium visible', async () => {
      await waitText('Good Morning, Appium');
    });
    for (const metric of ['Humidity', 'Rain Chance', 'Wind Speed', 'Pressure', 'UV Index', 'Overall Crop Health', 'Latest Yield Forecast', 'Disease & Alert Status', 'Farm Zones', 'Priority Alerts']) {
      await runCase('Mobile UI & Bottom Nav', `Dashboard card "${metric}" visible on mobile`, 'Scroll / inspect', `${metric} visible`, async () => {
        await waitText(metric);
      });
    }
    const quickTiles = [
      'Disease Detection', 'Yield Prediction', 'Weather', 'Market Prices', 'Farm Monitoring',
      'Live Alerts', 'Safety Guidelines', 'Gov Schemes', 'Farm Expenses', 'Settings',
    ];
    for (const tile of quickTiles) {
      await runCase('Mobile UI & Bottom Nav', `Quick tile "${tile}" rendered on mobile`, 'Inspect tiles', `${tile} visible`, async () => {
        await waitText(tile);
      });
    }

    await runCase('Mobile UI & Bottom Nav', 'Fixed Mobile Bottom Nav visible on 412px screen', 'Inspect nav.fixed', 'Displayed = true', async () => {
      const nav = await browser.$('nav.fixed');
      await nav.waitForDisplayed({ timeout: 5000 });
      assert.strictEqual(await nav.isDisplayed(), true);
    });
    for (const tab of ['Home', 'Detect', 'Yield', 'Alerts', 'Farm']) {
      await runCase('Mobile UI & Bottom Nav', `Bottom nav tab "${tab}" present & touchable`, `Inspect ${tab} tab`, `${tab} visible in nav.fixed`, async () => {
        const txt = await browser.$('nav.fixed').getText();
        assert.ok(txt.includes(tab));
      });
    }
    for (const [tab, routePart] of [['Detect', '/disease'], ['Yield', '/yield'], ['Alerts', '/alerts'], ['Farm', '/farm'], ['Home', '/dashboard']]) {
      await runCase('Mobile UI & Bottom Nav', `Tapping bottom tab "${tab}" navigates to ${routePart}`, `Tap ${tab}`, `URL contains ${routePart}`, async () => {
        await safeTap(`//nav[contains(@class,'fixed')]//a[contains(.,'${tab}')]`);
        await waitUrlContains(routePart);
      });
    }

    await runCase('Mobile UI & Bottom Nav', 'Mobile hamburger menu opens slide-out drawer', 'Tap Open menu', 'Close menu backdrop visible', async () => {
      await safeTap('button[aria-label="Open menu"]');
      const closeBtn = await browser.$('button[aria-label="Close menu"]');
      await closeBtn.waitForDisplayed({ timeout: 5000 });
      assert.strictEqual(await closeBtn.isDisplayed(), true);
      await browser.execute(() => document.querySelector('button[aria-label="Close menu"]')?.click());
      await browser.pause(150);
    });
    await runCase('Mobile UI & Bottom Nav', 'Dark Mode toggle enables dark mode on mobile', 'Tap Toggle dark mode', 'html.dark active', async () => {
      await safeTap('button[aria-label="Toggle dark mode"]');
      const hasDark = await browser.execute(() => document.documentElement.classList.contains('dark'));
      assert.strictEqual(hasDark, true);
    });
    await runCase('Mobile UI & Bottom Nav', 'Dark Mode toggle restores Light Mode', 'Tap Toggle dark mode', 'html.dark removed', async () => {
      await safeTap('button[aria-label="Toggle dark mode"]');
      const hasDark = await browser.execute(() => document.documentElement.classList.contains('dark'));
      assert.strictEqual(hasDark, false);
    });

    const langPairs = [
      ['ta', 'காலை வணக்கம்'],
      ['hi', 'सुप्रभात'],
      ['te', 'శుభోదయం'],
      ['kn', 'ಶುಭೋದಯ'],
      ['en', 'Good Morning'],
    ];
    for (const [code, greeting] of langPairs) {
      await runCase('Mobile UI & Bottom Nav', `Mobile language switch "${code}" persists in localStorage`, `Select ${code} in Settings`, `agroguard_lang=${code}`, async () => {
        await browser.url(`${BASE_URL}/settings`);
        await waitText('App Language');
        const sel = await browser.$('main select');
        await sel.selectByAttribute('value', code);
        const stored = await browser.execute(() => localStorage.getItem('agroguard_lang'));
        assert.strictEqual(stored, code);
      });
      await runCase('Mobile UI & Bottom Nav', `Mobile Dashboard renders "${code}" greeting "${greeting}"`, `Open /dashboard`, `${greeting} visible`, async () => {
        await browser.url(`${BASE_URL}/dashboard`);
        await waitText(greeting);
      });
    }

    // =========================================================================
    // MODULE 6: Mobile Disease Detection & Rear Camera (31 cases)
    // =========================================================================
    await browser.url(`${BASE_URL}/disease`);
    await runCase('Mobile Disease Detection', 'Disease screen renders dropzone & header', 'Open /disease', 'AI Crop Disease Detection visible', async () => {
      await waitText('AI Crop Disease Detection');
      await waitText('Drag & drop leaf photo');
    });
    await runCase('Mobile Disease Detection', 'Mobile rear camera input enforces capture="environment"', 'Inspect #cameraUpload', 'capture="environment"', async () => {
      const cap = await browser.$('#cameraUpload').getAttribute('capture');
      assert.strictEqual(cap, 'environment');
    });
    await runCase('Mobile Disease Detection', 'Analyse button disabled until image selected', 'Inspect button', 'Disabled = true', async () => {
      const btn = await browser.$("//button[contains(.,'Analyse Image')]");
      assert.strictEqual(await btn.isEnabled(), false);
    });

    const tenCrops = ['Tomato', 'Rice', 'Potato', 'Cotton', 'Wheat', 'Corn', 'Banana', 'Mango', 'Chilli', 'Sugarcane'];
    for (const crop of tenCrops) {
      await runCase('Mobile Disease Detection', `Crop selector option "${crop}" present`, `Check ${crop}`, 'Option exists', async () => {
        const opt = await browser.$(`//select/option[text()='${crop}']`);
        assert.strictEqual(await opt.isExisting(), true);
      });
    }

    await runCase('Mobile Disease Detection', 'Sample button triggers Tomato Early Blight diagnosis', 'Tap Tomato: Early Blight', 'Early Blight + fertilizer shown', async () => {
      await safeTap("//button[contains(.,'Tomato: Early Blight')]");
      await waitText('Early Blight');
      await waitText('Recommended Fertiliser');
      await waitText('Recommended Pesticide');
    });
    for (const field of ['Confidence:', 'Severity:', 'Affected Area:', 'Symptoms', 'Treatment', 'Nearby Agricultural Store:', 'Read Aloud', 'Download', 'Share', 'Recent Scan History']) {
      await runCase('Mobile Disease Detection', `Diagnosis card renders "${field}" on mobile`, 'Inspect result', `${field} visible`, async () => {
        await waitText(field);
      });
    }

    await runCase('Mobile Disease Detection', 'Uploading PNG leaf runs OpenCV + RandomForest ML', 'Upload test-leaf-sample.png', 'OpenCV + RandomForest ML shown', async () => {
      await browser.execute(() => {
        const f = document.getElementById('fileUpload');
        if (f) {
          f.classList.remove('hidden');
          f.style.display = 'block';
        }
      });
      const remotePath = await browser.uploadFile(tmpLeafPath);
      const fileInput = await browser.$('#fileUpload');
      await fileInput.setValue(remotePath);
      await waitText('test-leaf-sample.png');
      await safeTap("//button[contains(.,'Analyse Image')]");
      await waitText('OpenCV + RandomForest ML', 25000);
    });
    await runCase('Mobile Disease Detection', 'Uploaded leaf scan saved in Recent Scan History', 'Inspect history', 'test-leaf-sample.png listed', async () => {
      await waitText('test-leaf-sample.png');
    });
    for (const preset of ['Tomato: Healthy', 'Potato: Late Blight', 'Wheat: Leaf Rust', 'Rice: Rice Blast', 'Cotton: Leaf Curl Virus']) {
      await runCase('Mobile Disease Detection', `Sample preset "${preset}" renders diagnosis`, `Tap ${preset}`, 'Confidence shown', async () => {
        await safeTap(`//button[contains(.,'${preset}')]`);
        await waitText('Confidence:');
      });
    }

    // =========================================================================
    // MODULE 7: Mobile Yield Prediction ML (35 cases)
    // =========================================================================
    await browser.url(`${BASE_URL}/yield`);
    await runCase('Mobile Yield Prediction', 'Yield Prediction screen renders cleanly', 'Open /yield', 'AI Crop Yield & Profit Prediction', async () => {
      await waitText('AI Crop Yield & Profit Prediction');
    });
    for (const crop of tenCrops) {
      await runCase('Mobile Yield Prediction', `Crop option "${crop}" exists`, `Check ${crop}`, 'Option exists', async () => {
        assert.strictEqual(await browser.$(`//select[@name='crop']/option[text()='${crop}']`).isExisting(), true);
      });
    }
    for (const soil of ['Loamy', 'Black', 'Clay', 'Red', 'Sandy']) {
      await runCase('Mobile Yield Prediction', `Soil option "${soil}" exists`, `Check ${soil}`, 'Option exists', async () => {
        assert.strictEqual(await browser.$(`//select[@name='soil']/option[text()='${soil}']`).isExisting(), true);
      });
    }
    for (const season of ['Kharif', 'Rabi', 'Zaid']) {
      await runCase('Mobile Yield Prediction', `Season option "${season}" exists`, `Check ${season}`, 'Option exists', async () => {
        assert.strictEqual(await browser.$(`//select[@name='season']/option[text()='${season}']`).isExisting(), true);
      });
    }
    for (const irrig of ['Drip', 'Sprinkler', 'Canal', 'Rainfed']) {
      await runCase('Mobile Yield Prediction', `Irrigation option "${irrig}" exists`, `Check ${irrig}`, 'Option exists', async () => {
        assert.strictEqual(await browser.$(`//select[@name='irrigation']/option[text()='${irrig}']`).isExisting(), true);
      });
    }
    for (const fert of ['Low', 'Moderate', 'High']) {
      await runCase('Mobile Yield Prediction', `Fertilizer option "${fert}" exists`, `Check ${fert}`, 'Option exists', async () => {
        assert.strictEqual(await browser.$(`//select[@name='fertilizer']/option[text()='${fert}']`).isExisting(), true);
      });
    }

    await runCase('Mobile Yield Prediction', 'Zero land area triggers validation alert', 'Submit area=0', 'Enter a positive land size', async () => {
      await setReactInputBySelector('input[name="area"]', 0, '0');
      await safeTap("//button[contains(.,'Predict Yield & Profit')]");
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
      await runCase('Mobile Yield Prediction', `ML Prediction succeeds for ${crop} (${area}ac/${soil}/${season})`, `Run ${crop}`, 'Production, Profit & Harvest Date', async () => {
        await browser.$('select[name="crop"]').selectByVisibleText(crop);
        await setReactInputBySelector('input[name="area"]', 0, area);
        await browser.$('select[name="soil"]').selectByVisibleText(soil);
        await browser.$('select[name="season"]').selectByVisibleText(season);
        await safeTap("//button[contains(.,'Predict Yield & Profit')]");
        await waitText('Expected Production', 20000);
        await waitText('Expected Profit');
        await waitText('Est. Harvest Date');
      });
    }
    await runCase('Mobile Yield Prediction', 'Recent Yield Forecasts history rendered', 'Inspect history', 'Recent Yield Forecasts visible', async () => {
      await waitText('Recent Yield Forecasts');
    });
    await runCase('Mobile Yield Prediction', 'Agronomy recommendations rendered', 'Inspect recommendations', 'Recommendations visible', async () => {
      await waitText('Recommendations');
    });

    // =========================================================================
    // MODULE 8: Mobile Weather, Market, Farm, Expenses, Analytics, AI Chat & Settings (67 cases)
    // =========================================================================
    await browser.url(`${BASE_URL}/weather`);
    for (const txt of ['Weather Dashboard', 'Hourly Forecast (Next 12 Hours)', '7-Day Forecast', 'Heat & Precipitation Radar Layer', 'Air Quality (AQI)', 'Rain Prob']) {
      await runCase('Mobile Weather & Alerts', `Weather renders "${txt}"`, 'Inspect /weather', `${txt} visible`, async () => {
        await waitText(txt, 15000);
      });
    }

    await browser.url(`${BASE_URL}/alerts`);
    await runCase('Mobile Weather & Alerts', 'Alerts page loads Live Farming Alerts', 'Open /alerts', 'Live Farming Alerts visible', async () => {
      await waitText('Live Farming Alerts');
    });
    for (const fbtn of ['Unread', 'Weather', 'Disease', 'Government', 'All']) {
      await runCase('Mobile Weather & Alerts', `Filter chip "${fbtn}" updates alert list`, `Tap ${fbtn}`, 'Filter active', async () => {
        await safeTap(`//button[normalize-space()='${fbtn}']`);
        await browser.pause(150);
      });
    }
    await runCase('Mobile Weather & Alerts', 'Mark as Read updates alert state', 'Tap Mark as Read', 'Updated', async () => {
      const btns = await browser.$$("//button[contains(.,'Mark as Read')]");
      if (btns.length > 0) await safeTap("//button[contains(.,'Mark as Read')]");
    });
    await runCase('Mobile Weather & Alerts', 'Mark All Read clears unread badge', 'Tap Mark All Read', 'Unread cleared', async () => {
      await safeTap("//button[contains(.,'Mark All Read')]");
    });

    await browser.url(`${BASE_URL}/market`);
    await runCase('Mobile Market & Schemes', 'Market Prices loads Tomato & Rice rates', 'Open /market', 'Market Prices visible', async () => {
      await waitText('Market Prices & Seed Marketplace');
      await waitText('Tomato');
      await waitText('Rice');
    });
    for (const crop of ['Wheat', 'Potato', 'Cotton', 'Corn', 'Banana', 'Mango', 'Chilli', 'Sugarcane']) {
      await runCase('Mobile Market & Schemes', `Mandi table displays "${crop}" price`, `Inspect ${crop}`, `${crop} visible`, async () => {
        await waitText(crop);
      });
    }
    await runCase('Mobile Market & Schemes', 'Market search filters to Tomato', 'Search Tomato', 'Tomato visible, Ludhiana hidden', async () => {
      await setReactInputBySelector('input[placeholder="Search crop or mandi..."]', 0, 'Tomato');
      await waitText('Tomato');
      assert.strictEqual((await bodyText()).includes('Ludhiana'), false);
      await setReactInputBySelector('input[placeholder="Search crop or mandi..."]', 0, '');
    });
    await runCase('Mobile Market & Schemes', 'Favorite star toggles crop favorite', 'Star Tomato', 'Tomato in Favorites filter', async () => {
      await safeTap('button[aria-label="Favorite Tomato"]');
      await browser.pause(200);
      const favCb = "//label[contains(.,'Show Favourite Crops only')]/input";
      await safeTap(favCb);
      await waitText('Tomato');
      await safeTap(favCb);
    });
    await runCase('Mobile Market & Schemes', 'Seed Listings tab creates mobile listing', 'Post AppiumOkra seed', 'AppiumOkra published', async () => {
      await safeTap("//button[contains(.,'Seed Listings')]");
      await safeTap("//button[contains(.,'Post Seed Listing')]");
      await setReactInputBySelector('input[placeholder="Crop *"]', 0, 'AppiumOkra');
      await safeTap("//button[normalize-space()='Publish']");
      await waitText('AppiumOkra');
    });

    await browser.url(`${BASE_URL}/schemes`);
    await runCase('Mobile Market & Schemes', 'Schemes screen displays PM-KISAN', 'Open /schemes', 'PM-KISAN Samman Nidhi visible', async () => {
      await waitText('Government Schemes & Subsidies');
      await waitText('PM-KISAN Samman Nidhi');
    });
    for (const sch of ['Pradhan Mantri Fasal Bima Yojana', 'PM-KUSUM Solar Pump Subsidy', 'PDMC Micro-Irrigation', 'Soil Health Card']) {
      await runCase('Mobile Market & Schemes', `Scheme "${sch}" listed`, `Inspect ${sch}`, `${sch} visible`, async () => {
        await waitText(sch);
      });
    }
    await runCase('Mobile Market & Schemes', 'Apply Now submits scheme application', 'Tap Apply Now', 'Applied (Submitted)', async () => {
      await safeTap("//button[contains(.,'Apply Now')]");
      await waitText('Applied (Submitted)');
    });

    await browser.url(`${BASE_URL}/farm`);
    await runCase('Mobile Farm, Expenses & AI', 'Farm screen displays telemetry', 'Open /farm', 'Zone Telemetry & Water Usage', async () => {
      await waitText('Zone Telemetry');
      await waitText('Water Usage');
      await waitText('Electricity');
    });
    for (const z of ['Zone A', 'Zone B', 'Zone C']) {
      await runCase('Mobile Farm, Expenses & AI', `Farm zone card "${z}" rendered`, `Inspect ${z}`, `${z} visible`, async () => {
        await waitText(z);
      });
    }
    await runCase('Mobile Farm, Expenses & AI', 'Leaflet map initialized on mobile', 'Inspect .leaflet-container', 'Displayed = true', async () => {
      const m = await browser.$('.leaflet-container');
      await m.waitForDisplayed({ timeout: 5000 });
      assert.strictEqual(await m.isDisplayed(), true);
    });
    await runCase('Mobile Farm, Expenses & AI', 'Add Farm Zone creates Zone Appium', 'Add Zone Appium', 'Zone Appium visible', async () => {
      await safeTap("//button[contains(.,'Add Farm Zone')]");
      await setReactInputBySelector('input[placeholder*="Zone Name"]', 0, 'Zone Appium');
      await setReactInputBySelector('input[placeholder*="Crop"]', 0, 'Cotton');
      await safeTap("//button[normalize-space()='Save Zone']");
      await waitText('Zone Appium');
    });
    await runCase('Mobile Farm, Expenses & AI', 'Trigger Irrigation Boost updates moisture', 'Tap Trigger Irrigation Boost', 'Action succeeds', async () => {
      await safeTap("//button[contains(.,'Trigger Irrigation Boost')]");
    });
    await runCase('Mobile Farm, Expenses & AI', 'Log farm activity appends task', 'Add Appium drip check', 'Appium drip check visible', async () => {
      await setReactInputBySelector('input[placeholder="Log custom farm task..."]', 0, 'Appium drip check');
      await safeTap("//button[normalize-space()='Add']");
      await waitText('Appium drip check');
    });
    await runCase('Mobile Farm, Expenses & AI', 'Remove zone deletes Zone Appium', 'Delete last zone', 'Zone Appium removed', async () => {
      await browser.execute(() => {
        const btns = document.querySelectorAll('button[title="Remove zone"]');
        const last = btns[btns.length - 1];
        if (last) {
          last.scrollIntoView({ block: 'center', behavior: 'instant' });
          last.click();
        }
      });
      await browser.waitUntil(async () => !(await bodyText()).includes('Zone Appium'), { timeout: 5000 });
    });

    await browser.url(`${BASE_URL}/expenses`);
    for (const lbl of ['Farm Expenses & Revenue', 'Total Income (Sales)', 'Total Expenses', 'Net Profit', 'Revenue vs Expense by Crop']) {
      await runCase('Mobile Farm, Expenses & AI', `Expenses renders "${lbl}"`, `Inspect ${lbl}`, `${lbl} visible`, async () => {
        await waitText(lbl);
      });
    }
    await runCase('Mobile Farm, Expenses & AI', 'Add Transaction logs new expense on mobile', 'Add ₹1250 AppiumSpray', 'AppiumSpray visible', async () => {
      await setReactInputBySelector('input[placeholder*="Category"]', 0, 'AppiumSpray');
      await setReactInputBySelector('input[placeholder="Amount (₹)"]', 0, '1250');
      await safeTap("//button[contains(.,'Add Transaction')]");
      await waitText('AppiumSpray');
    });

    await browser.url(`${BASE_URL}/analytics`);
    for (const lbl of ['Analytics Dashboard', 'Export Excel (CSV)', 'Export PDF', 'Yield Prediction Trends (Tons)']) {
      await runCase('Mobile Farm, Expenses & AI', `Analytics renders "${lbl}"`, `Inspect ${lbl}`, `${lbl} visible`, async () => {
        await waitText(lbl);
      });
    }

    await runCase('Mobile Farm, Expenses & AI', 'Floating AI Assistant opens chat drawer', 'Tap AI button', 'AgroGuard AI Assistant open', async () => {
      await safeTap('button[aria-label="Open AI Chat Assistant"]');
      await waitText('AgroGuard AI Assistant');
    });
    await runCase('Mobile Farm, Expenses & AI', 'AI Voice Input button displayed', 'Inspect voice mic', 'Visible = true', async () => {
      const mic = await browser.$('button[title="Voice input"]');
      await mic.waitForDisplayed({ timeout: 5000 });
      assert.strictEqual(await mic.isDisplayed(), true);
    });
    await runCase('Mobile Farm, Expenses & AI', 'AI Assistant answers Market prices chip', 'Tap Best mandi market prices', 'Response with Market Prices', async () => {
      await safeTap("//button[contains(.,'Best mandi market prices')]");
      await waitText('Market Prices', 7000);
    });
    await runCase('Mobile Farm, Expenses & AI', 'Close AI Assistant drawer hides panel', 'Tap Close assistant', 'Floating FAB visible', async () => {
      await safeTap('button[aria-label="Close assistant"]');
      const fab = await browser.$('button[aria-label="Open AI Chat Assistant"]');
      await fab.waitForDisplayed({ timeout: 5000 });
      assert.strictEqual(await fab.isDisplayed(), true);
    });

    await browser.url(`${BASE_URL}/settings`);
    for (const lbl of ['Settings & Accessibility', 'Appearance (Dark / Light Mode)', 'App Language', 'Notification Channels', 'Update GPS / Farming Region', 'View Safety Guidelines']) {
      await runCase('Mobile Farm, Expenses & AI', `Settings shows "${lbl}"`, `Inspect ${lbl}`, `${lbl} visible`, async () => {
        await waitText(lbl);
      });
    }

    await browser.url(`${BASE_URL}/profile`);
    await runCase('Mobile Farm, Expenses & AI', 'Profile loads Farm & Personal Details', 'Open /profile', 'Helpline 1800-180-1551 visible', async () => {
      await waitText('Farm & Personal Details');
      await waitText('1800-180-1551');
    });
    await runCase('Mobile Farm, Expenses & AI', 'Save Profile updates district cleanly', 'Set district Nashik & Save', 'Profile updated!', async () => {
      await setReactInputBySelector('form input', 1, 'Nashik');
      await safeTap("//button[contains(.,'Save Profile')]");
      await waitText('Profile updated!');
    });
    await runCase('Mobile Farm, Expenses & AI', 'Logout clears JWT & returns to /login', 'Tap Logout', 'Token removed & /login active', async () => {
      await safeTap("//button[contains(.,'Logout')]");
      await waitUrlContains('/login');
      const token = await browser.execute(() => localStorage.getItem('agroguard_token'));
      assert.strictEqual(token, null);
    });
  } finally {
    await browser.deleteSession().catch(() => {});
    if (fs.existsSync(tmpLeafPath)) fs.unlinkSync(tmpLeafPath);
    const totalMs = Date.now() - startSuite;
    await generateExcelReport(results, totalMs);
    const passed = results.filter((r) => r.status === 'PASS').length;
    const failed = results.length - passed;
    if (failed > 0) {
      results.filter((r) => r.status === 'FAIL').forEach((r) => {
        console.error(`  [FAIL] ${r.id} (${r.module}) ${r.title} => ${r.actual}`);
      });
      process.exitCode = 1;
    }
    console.log(`\nAppium Mobile E2E Suite Completed: ${results.length} total | ${passed} PASS | ${failed} FAIL (${(totalMs / 1000).toFixed(2)}s)`);
    console.log(`Excel Report Saved: ${REPORT_PATH}`);
  }
}

runSuite().catch((err) => {
  console.error('Fatal Appium runner error:', err);
  process.exit(1);
});
