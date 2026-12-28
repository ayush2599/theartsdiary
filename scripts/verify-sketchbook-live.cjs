const { chromium } = require('@playwright/test');
const verify = require('../tests/helpers/verify-live-sketchbook.cjs');
(async () => {
  let server, timer, result = 0;
  try {
    server = await chromium.launchServer({channel:'chromium',headless:true,timeout:30000,args:['--enable-unsafe-swiftshader']});
    const browser = await chromium.connect(server.wsEndpoint());
    console.log('Browser ready');
    timer = setTimeout(() => server.process()?.kill('SIGKILL'), 180000);
    const context = await browser.newContext({baseURL:process.env.SKETCHBOOK_URL || 'http://127.0.0.1:3000',viewport:{width:1440,height:1080}});
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(30000);
    await verify({page});
  } catch (error) {
    result = 1;
    console.error(error);
  } finally {
    clearTimeout(timer);
    if (server) {
      // Only this command's isolated browser is terminated. Its Windows shutdown
      // can leave a protocol handle open after all assertions have completed.
      await Promise.race([server.kill().catch(() => {}),new Promise(resolve => setTimeout(resolve,3000))]);
      if (server.process()?.exitCode === null) server.process().kill('SIGKILL');
    }
  }
  // The report is written synchronously before cleanup; preserve assertion status
  // while preventing a stale Windows browser pipe from holding the CLI open.
  setTimeout(() => process.exit(result),50);
})();
