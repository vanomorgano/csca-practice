'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');
const { remote } = require('webdriverio');

const root = path.resolve(__dirname, '..');
const appiumUrl = new URL(process.env.CSCA_APPIUM_URL || 'http://127.0.0.1:4723/');
const siteUrl = process.env.CSCA_IOS_SITE_URL || 'https://vanomorgano.github.io/csca-practice/';

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function startServer() {
  if (process.env.CSCA_APPIUM_URL) return null;
  const command = path.join(root, 'node_modules', '.bin', 'appium');
  const child = spawn(command, ['--address', '127.0.0.1', '--port', String(appiumUrl.port || 4723), '--log-level', 'warn'], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'pipe'],
    env: process.env
  });
  let diagnostics = '';
  child.stderr.on('data', chunk => { diagnostics = (diagnostics + chunk.toString()).slice(-8000); });

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Appium не запустился. ' + diagnostics);
    try {
      const response = await fetch(new URL('status', appiumUrl));
      if (response.ok) return child;
    } catch { /* Wait for the local server socket. */ }
    await wait(300);
  }
  child.kill();
  throw new Error('Appium не открыл локальный порт за 60 секунд. ' + diagnostics);
}

function deviceCapabilities() {
  const udid = process.env.CSCA_IOS_UDID;
  if (!udid) throw new Error('Укажите CSCA_IOS_UDID из Xcode → Window → Devices and Simulators. Значение не нужно присылать в чат.');

  const capabilities = {
    platformName: 'iOS',
    browserName: 'Safari',
    'appium:automationName': 'XCUITest',
    'appium:deviceName': process.env.CSCA_IOS_DEVICE_NAME || 'iPhone USB',
    'appium:udid': udid,
    'appium:newCommandTimeout': 120,
    'appium:useNewWDA': false
  };
  if (process.env.CSCA_IOS_VERSION) capabilities['appium:platformVersion'] = process.env.CSCA_IOS_VERSION;
  if (process.env.CSCA_IOS_TEAM_ID) {
    capabilities['appium:xcodeOrgId'] = process.env.CSCA_IOS_TEAM_ID;
    capabilities['appium:xcodeSigningId'] = 'Apple Development';
  }
  if (process.env.CSCA_WDA_BUNDLE_ID) capabilities['appium:updatedWDABundleId'] = process.env.CSCA_WDA_BUNDLE_ID;
  return capabilities;
}

async function createDriver(capabilities = deviceCapabilities()) {
  return remote({
    protocol: appiumUrl.protocol.slice(0, -1),
    hostname: appiumUrl.hostname,
    port: Number(appiumUrl.port || 4723),
    path: appiumUrl.pathname.replace(/\/$/, '') || '/',
    logLevel: 'warn',
    connectionRetryTimeout: 120_000,
    connectionRetryCount: 0,
    capabilities
  });
}

module.exports = { createDriver, deviceCapabilities, siteUrl, startServer, wait };
