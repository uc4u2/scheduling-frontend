const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const next = process.env.SCHEDULAA_TENANT_WEB_DIR || path.resolve(__dirname,"../../../tenant-web-next");
const { chromium, webkit } = createRequire(path.join(next,"package.json"))("@playwright/test");
const output = process.env.BOOKING_BROWSER_OUTPUT;
if (!output) throw new Error("Set BOOKING_BROWSER_OUTPUT");
const screenshots = path.join(output,"screenshots");
fs.mkdirSync(screenshots,{recursive:true});
const appOrigin = "http://booking-fixture.test";
const outerOrigin = "http://salon-fixture.test";
const theme = ":root{--sched-primary:#785448;--page-btn-bg:#785448;--page-btn-color:#fff;--page-surface-bg:#fffaf5;--page-calendar-surface:#fffaf5;--page-body-color:#302322;--page-border-color:#d9cac2;--page-btn-bg-soft:#f1e4dc;--theme-card:#fffaf5;--theme-surface:#f1e4dc;--theme-fg:#302322;}body{margin:0;background:#fffaf5;}";
const html = (script, css = "") => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${css}<style>${theme}</style><div id="root"></div><script src="/${script}"></script>`;
const widths = [[320,640],[360,780],[375,812],[390,844],[412,915],[430,932],[768,1024],[1024,768],[1440,900],[667,375],[844,390]];
const isTouch = ([width]) => width <= 1024;
const routePage = async (page, beforeFrameBundle) => {
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== appOrigin && url.origin !== outerOrigin) return route.abort();
    const filename = url.pathname.slice(1);
    if (/^[a-zA-Z0-9_.-]+\.(?:js|css)$/.test(filename) && fs.existsSync(path.join(output,filename))) {
      if (url.origin===appOrigin && filename==="bundle.js" && beforeFrameBundle) await beforeFrameBundle;
      return route.fulfill({contentType:filename.endsWith(".css")?"text/css":"application/javascript",body:fs.readFileSync(path.join(output,filename))});
    }
    if (url.origin === outerOrigin && url.pathname === "/") return route.fulfill({contentType:"text/html",body:html("next-bundle.js",'<link rel="stylesheet" href="/next.css">')});
    if (url.origin === appOrigin && /^(?:\/|\/fixture\/)?(?:book|services(?:\/12(?:\/employees\/7)?)?)?\/?$/.test(url.pathname)) return route.fulfill({contentType:"text/html",body:html("bundle.js")});
    return route.fulfill({status:404,body:"fixture only"});
  });
};
function act(locator,touch) { return touch ? locator.tap({timeout:6500}) : locator.click({timeout:6500}); }
async function keyboardActivate(page,locator) {
  for(let step=0;step<40;step++) {
    if(await locator.evaluate(el=>document.activeElement===el)) {
      await page.keyboard.press("Enter");
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error("Could not reach the intended calendar control with Tab");
}
async function overflow(frame) {
  return frame.evaluate(() => ({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth,
    modal:[...document.querySelectorAll('.MuiDialog-paper, .MuiDrawer-paper')].filter(el=>el.getBoundingClientRect().width>0 && getComputedStyle(el).visibility!=="hidden").map(el=>({client:el.clientWidth,scroll:el.scrollWidth}))}));
}
function assertOverflow(record) {
  assert(record.document<=record.viewport+1,`document overflow ${JSON.stringify(record)}`);
  assert(record.modal.every(x=>x.scroll<=x.client+1),`modal overflow ${JSON.stringify(record)}`);
}
async function touchScroll(page, scope) {
  await page.bringToFront();
  // Let the real slide transition finish before measuring the touch origin.
  await scope.evaluate(async el => {
    const paper=el.closest('.MuiDrawer-paper');
    await Promise.allSettled(paper.getAnimations().map(animation=>animation.finished));
  });
  const bounds = await scope.evaluate(el => {
    const region = Array.from(el.querySelectorAll("div")).find(node =>
      getComputedStyle(node).overflowY === "auto" && node.scrollHeight > node.clientHeight + 2);
    if (!region) return null;
    const rect = region.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height * .75, endY: rect.y + rect.height * .25 };
  });
  assert(bounds, "The mobile time sheet must have a genuinely scrollable region");
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x:bounds.x,y:bounds.y}]});
  for(let step=1;step<=10;step++) {
    await session.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x:bounds.x,y:bounds.y+(bounds.endY-bounds.y)*step/10}]});
    await page.waitForTimeout(40);
  }
  await session.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.MuiDrawer-root:not([aria-hidden="true"]) div')).some(node=>node.scrollTop>0),null,{timeout:3500});
  await session.detach();
}
async function closeSheet(frame,label,touch) {
  const drawer=frame.getByRole("dialog",{name:label,exact:true});
  if (await drawer.count()) {
    await act(drawer.getByRole("button",{name:"Close available times",exact:true}),touch);
    await drawer.waitFor({state:"hidden"});
  }
}
async function selectAll(frame,page,touch,mobile,options) {
  await act(frame.getByRole("button",{name:/check availability/i}),touch);
  const calendar=frame.locator('.MuiDialog-paper');
  if (options.navigateDate) {
    if (mobile) {
      await frame.getByRole("dialog",{name:"Choose a time"}).waitFor();
      await closeSheet(frame,"Choose a time",touch);
    }
    await act(calendar.getByRole("button",{name:"▶",exact:true}),touch);
    await calendar.getByText("February 2027",{exact:true}).waitFor();
    await act(calendar.getByRole("button",{name:"◀",exact:true}),touch);
    await calendar.getByText("January 2027",{exact:true}).waitFor();
    await act(calendar.getByText("31",{exact:true}),touch);
    await frame.waitForFunction(()=>window.fixtureLookups?.some(x=>x.date==="2027-01-31"));
  }
  const timeScope=mobile?frame.getByRole("dialog",{name:"Choose a time"}):calendar;
  const time=timeScope.locator('button[title="2 providers available at this time"]').first();
  await time.waitFor();
  assert.match(await time.innerText(), /10:00 AM.*America\/Vancouver/);
  assert.equal(await timeScope.locator('button[title="This slot is already booked"]:not(:disabled)').count(),0);
  if (options.screenshot) await page.screenshot({path:path.join(screenshots,`${options.screenshot}-time.png`)});
  assertOverflow(await overflow(frame));
  if(options.swipe) await touchScroll(page,timeScope);
  if(options.keyboard) await keyboardActivate(page,time);
  else await act(time,touch);
  const providerScope=mobile?frame.getByRole("dialog",{name:"Choose a provider"}):calendar;
  const providers=providerScope.getByRole("button",{name:"Select",exact:true});
  await providers.first().waitFor({timeout:6500});
  // Wait for the selection-triggered availability refresh, which previously reopened the time sheet.
  await page.waitForTimeout(450);
  if(mobile) assert.equal(await frame.getByRole("dialog",{name:"Choose a time"}).count(),0);
  await providerScope.getByText("10:00 AM · America/Vancouver",{exact:true}).waitFor();
  await providerScope.getByText("1:00 PM · America/Toronto",{exact:true}).waitFor();
  const geometry=await providers.evaluateAll(buttons=>buttons.map(button=>{
    const row=button.parentElement;
    const details=row.firstElementChild;
    return {textRight:details.getBoundingClientRect().right,buttonLeft:button.getBoundingClientRect().left,
      textOverflow:details.scrollWidth-details.clientWidth};
  }));
  assert(geometry.every(row=>row.textRight<=row.buttonLeft+1&&row.textOverflow<=1),JSON.stringify(geometry));
  if(mobile && await frame.evaluate(()=>innerHeight>=600)) {
    const height=await providerScope.evaluate(el=>el.closest('.MuiDrawer-paper').getBoundingClientRect().height);
    assert(height<await frame.evaluate(()=>innerHeight*.75),`Short provider sheet height ${height}`);
  }
  if (options.screenshot) await page.screenshot({path:path.join(screenshots,`${options.screenshot}-providers.png`)});
  const providerButton=providers.nth(options.provider===8?1:0);
  if(options.keyboard) await keyboardActivate(page,providerButton);
  else await act(providerButton,touch);
  await act(frame.getByRole("button",{name:"Review & Continue",exact:true}),touch);
  await frame.getByText("Review Your Booking",{exact:true}).waitFor({timeout:6500});
}
async function validateReview(frame,expectedProvider,date) {
  const url=new URL(frame.url());
  const params=url.searchParams;
  assert.equal(params.get("employee_id"),String(expectedProvider));
  assert.equal(params.get("availability_id"),expectedProvider===7?"42":"43");
  assert.equal(params.get("start_utc"),`${date}T18:00:00.000Z`);
  assert.equal(params.get("timezone"),expectedProvider===7?"America/Vancouver":"America/Toronto");
  assert.equal(params.get("start_time"),expectedProvider===7?"10:00":"13:00");
  await frame.getByText(expectedProvider===7?"Vancouver Stylist":"Toronto Stylist",{exact:false}).first().waitFor();
  await frame.getByText(`Time: ${expectedProvider===7?"10:00":"13:00"}`,{exact:false}).first().waitFor();
  assertOverflow(await overflow(frame));
}
async function selectIndividual(frame,touch,mobile) {
  const date=frame.getByRole("button",{name:/January 31, 2027/});
  if (mobile) {
    const timeDrawer=frame.locator('.MuiDrawer-root').filter({hasText:"Select a time"});
    await timeDrawer.waitFor();
    await act(timeDrawer.getByRole("button",{name:"",exact:true}).first(),touch);
    await timeDrawer.waitFor({state:"hidden"});
  }
  await act(frame.getByRole("button",{name:"Next month"}),touch);
  await frame.getByText("February 2027",{exact:true}).waitFor();
  await act(frame.getByRole("button",{name:"Previous month"}),touch);
  await act(date,touch);
  await frame.getByText("Available times for 01/31/2027",{exact:true}).waitFor();
  const scope=mobile?frame.locator('.MuiDrawer-root').filter({hasText:"Select a time"}):frame;
  const time=scope.getByRole("button",{name:"10:00",exact:true}).first();
  await time.waitFor();
  await act(time,touch);
  await act(frame.getByRole("button",{name:"Review & Continue",exact:true}),touch);
  await frame.getByText("Review Your Booking",{exact:true}).waitFor({timeout:6500});
}
async function journey(browser,mode,dimensions,zone) {
  const [width,height]=dimensions;
  const touch=isTouch(dimensions);
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,timezoneId:zone,locale:"en-US"});
  const page=await context.newPage(); page.setDefaultTimeout(6500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  const label=`${mode}-${width}x${height}`;
  if (mode==="all" && width===390) await context.tracing.start({screenshots:true,snapshots:true,sources:false});
  try {
    await page.clock.setFixedTime(new Date("2027-01-30T12:00:00Z"));
    let releaseFrame;
    const beforeFrameBundle=mode==="embedded"?new Promise(resolve=>{releaseFrame=resolve;}):null;
    await routePage(page,beforeFrameBundle);
    const entry=mode==="individual"?"/services/12/employees/7":mode==="direct"?"/book?service_id=12":"/services/12";
    let frame=page.mainFrame();
    if(mode==="embedded") {
      // Verify the real Next modal waits for the frame readiness message.
      await page.goto(outerOrigin+"/?src="+encodeURIComponent(entry+"?embed=1"));
      await act(page.getByRole("button",{name:"Open booking"}),touch);
      const iframe=page.locator('iframe[title="Salon booking"]');
      await iframe.waitFor();
      assert.equal(await iframe.getAttribute("aria-busy"),"true");
      await page.getByRole("status").filter({hasText:"Loading current availability"}).waitFor();
      releaseFrame();
      await page.waitForFunction(()=>document.querySelector('iframe[title="Salon booking"]')?.getAttribute('aria-busy')==='false');
      assertOverflow(await overflow(page.mainFrame()));
      frame=page.frames().find(f=>f.url().startsWith(appOrigin));
      assert(frame);
    } else await page.goto(appOrigin+entry);
    const mobile=await frame.evaluate(()=>innerWidth<600);
    if (mode==="individual") {
      await selectIndividual(frame,touch,mobile);
      await validateReview(frame,7,"2027-01-31");
    } else {
      const provider=width%2===0?7:8;
      await selectAll(frame,page,touch,mobile,{navigateDate:mode==="all",provider,
        screenshot: [375,390,1440].includes(width)&&mode==="all"?label:undefined,
        swipe:mode==="all"&&width===390&&browser.browserType().name()==="chromium", keyboard:mode==="keyboard"||(mode==="all"&&width===1440)});
      await validateReview(frame,provider,mode==="all"?"2027-01-31":"2027-01-30");
      if (mode==="all" && width===390) {
        await page.goBack();
        await frame.getByRole("button",{name:/check availability/i}).waitFor();
        await page.goForward();
        await frame.getByText("Review Your Booking",{exact:true}).waitFor();
        await validateReview(frame,provider,"2027-01-31");
        await page.goBack();
        await frame.getByRole("button",{name:/check availability/i}).waitFor();
        const alternate=provider===7?8:7;
        await selectAll(frame,page,touch,mobile,{provider:alternate});
        await validateReview(frame,alternate,"2027-01-30");
      }
    }
    if (mode==="all"&&width===390) await context.tracing.stop({path:path.join(output,"calendar-390-trace.zip")});
    assert.deepEqual(errors,[]);
    console.log("PASS",JSON.stringify({mode,width,height,zone,touch,frameWidth:await frame.evaluate(()=>innerWidth),review:true,overflow:true,errors}));
  } catch(error) {
    await page.screenshot({path:path.join(screenshots,`failure-${label}.png`)}).catch(()=>{});
    console.log("FAIL",JSON.stringify({mode,width,height,zone,touch,error:String(error.message).replace(/\x1b\[[0-9;]*m/g,""),errors}));
    return false;
  } finally {await context.close();}
  return true;
}
(async()=>{
  const selected=process.env.BOOKING_BROWSER_CASE;
  const cases=widths.flatMap(dimensions=>["all","individual","embedded"].map(mode=>[mode,dimensions]));
  cases.push(["direct",[375,812]],["direct",[1440,900]]);
  cases.push(["keyboard",[375,812]]);
  const engines=[["chromium",chromium],["webkit",webkit]];
  let failures=0;
  for(const [name,engine] of engines) {
    if(!fs.existsSync(engine.executablePath())) {console.log(`UNAVAILABLE ${name} executable`);continue;}
    const browser=await engine.launch({headless:true});
    try {
      const chosen=cases.filter(([mode,[width,height]])=>!selected||selected.split(",").includes(`${mode}-${width}x${height}`));
      // Give the CDP touch-gesture/trace case an exclusive active browser tab.
      // Other journeys use independent contexts and can run concurrently.
      const ordinary=chosen.filter(([mode,[width]])=>mode!=="all"||width!==390);
      for(const [mode,dimensions] of chosen.filter(([mode,[width]])=>mode==="all"&&width===390)) {
        if(!await journey(browser,mode,dimensions,"America/Vancouver")) failures++;
      }
      for(let i=0;i<ordinary.length;i+=3) {
        const results=await Promise.all(ordinary.slice(i,i+3).map(([mode,dimensions])=>journey(browser,mode,dimensions,{all:"America/Vancouver",individual:"America/Toronto",embedded:"Europe/London",direct:"America/Toronto",keyboard:"America/Vancouver"}[mode])));
        failures+=results.filter(x=>!x).length;
      }
    }finally{await browser.close();}
  }
  if(failures)process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1;});
