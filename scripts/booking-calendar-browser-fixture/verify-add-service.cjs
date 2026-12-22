const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const next = process.env.SCHEDULAA_TENANT_WEB_DIR || path.resolve(__dirname, "../../../tenant-web-next");
const { chromium, webkit } = createRequire(path.join(next, "package.json"))("@playwright/test");
const output = process.env.BOOKING_BROWSER_OUTPUT;
const evidence = process.env.BOOKING_BROWSER_EVIDENCE || output;
const baseline = process.env.BOOKING_EXPECT_BASELINE === "1";
const app = "http://app.localhost";
const custom = "http://classic-fixture.test";
const outer = "http://salon-fixture.test";
const alias = "http://alias-fixture.test";
const fixed = new Date("2027-01-30T12:00:00Z");
const theme = ":root{--sched-primary:#785448;--page-btn-bg:#785448;--page-btn-color:#fff;--page-surface-bg:#fffaf5;--page-calendar-surface:#fffaf5;--page-body-color:#302322;--page-border-color:#d9cac2;--page-btn-bg-soft:#f1e4dc;--theme-card:#fffaf5;--theme-surface:#f1e4dc;--theme-fg:#302322}body{margin:0;background:#fffaf5}";
const dimensions = [[320,700],[375,812],[390,844],[430,932],[481,852],[768,900],[1440,900]];
const screenshot = (page, name) => page.screenshot({path:path.join(evidence, `${name}.png`)});
const cart = async frame => {
  const { items, mutations } = await frame.evaluate(() => ({
    items: JSON.parse(sessionStorage.getItem("booking_cart") || "[]"),
    mutations: JSON.parse(sessionStorage.getItem("fixture_mutations") || "[]"),
  }));
  assert.deepEqual(mutations,[],"Browsing multiple appointments must not initiate a payment or write a booking");
  return items;
};
const act = (locator, touch) => touch ? locator.tap({timeout:10000}) : locator.click({timeout:10000});
async function setup(page) {
  await page.clock.setFixedTime(fixed);
  await page.addInitScript(({ authenticated, recurring, selectionCorrection }) => {
    if (!["http://app.localhost","http://classic-fixture.test","http://salon-fixture.test","http://alias-fixture.test"].includes(location.origin)) return;
    if (recurring) localStorage.setItem("fixture_recurring", "1");
    if (selectionCorrection) localStorage.setItem("fixture_selection_p1", "1");
    if (authenticated || recurring) {
      localStorage.setItem("token", "fixture."+btoa(JSON.stringify({role:"client",sub:"client:91"}))+".fixture");
      localStorage.setItem("role", "client");
    }
    window.navigationMessages = [];
    window.addEventListener("message", event => {
      if (event.data?.type === "schedulaa:transactional-navigate") window.navigationMessages.push({ href:event.data.href, origin:event.origin, sourceMatches:[...document.querySelectorAll("iframe")].some(frame=>frame.contentWindow===event.source) });
    });
  }, { authenticated: process.env.BOOKING_AUTH === "1", recurring: process.env.BOOKING_RECURRING === "1", selectionCorrection: process.env.BOOKING_SELECTION_P1 === "1" });
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (![app,custom,outer,alias].includes(url.origin)) return route.abort();
    const filename = url.pathname.slice(1);
    if (/^[\w.-]+\.(js|css)$/.test(filename) && fs.existsSync(path.join(output,filename))) {
      return route.fulfill({ contentType: filename.endsWith(".css") ? "text/css" : "application/javascript", body:fs.readFileSync(path.join(output,filename)) });
    }
    // Only the canonical public paths are present on the synthetic custom tenant.
    const legacyFrame = url.origin === outer && (/^\/services\/\d+(?:\/employees\/\d+)?$/.test(url.pathname) || url.pathname === "/book");
    if (url.origin === outer && !legacyFrame && !/^\/(?:services|basket|fixture\/(?:services|basket))?$/.test(url.pathname)) return route.fulfill({status:404,body:"Unknown fixture route"});
    if(url.origin === alias && !["/fixture/services","/fixture/basket"].includes(url.pathname)) return route.fulfill({status:404,body:"Unknown platform tenant route"});
    const nextPage = (url.origin === outer && !legacyFrame) || url.origin === alias;
    const body = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${nextPage?'<link rel="stylesheet" href="/next.css">':''}<style>${theme}</style><div id="root"></div><script src="/${nextPage?'next-bundle.js':'bundle.js'}"></script>`;
    return route.fulfill({contentType:"text/html",body});
  });
}
async function openService(page, mode, index, touch) {
  if (mode.startsWith("next")) await act(page.getByRole("button",{name:["Book haircut","Book treatment","Book studio"][index]}),touch);
  else await act(page.getByRole("button",{name:"View & Book"}).nth(index),touch);
  const locator = page.locator(`iframe[title="${mode.startsWith("next")?"Salon booking":"Service booking"}"]`);
  await locator.waitFor();
  const frame = await (await locator.elementHandle()).contentFrame();
  await frame.getByRole("button",{name:/check availability/i}).waitFor();
  return frame;
}
async function savedCatalogueCart(page, mode) {
  await page.locator('iframe[title="Service booking"],iframe[title="Salon booking"]').waitFor({state:"detached"});
  await page.getByRole("button",{name:mode.startsWith("next")?"Book haircut":"View & Book"}).first().waitFor();
  await page.waitForLoadState("domcontentloaded");
  return cart(page.mainFrame());
}
async function selectIndividual(frame, touch) {
  const mobile=await frame.evaluate(()=>innerWidth<600);
  const scope=mobile?frame.locator('.MuiDrawer-root').filter({hasText:"Select a time"}):frame;
  await act(scope.getByRole("button",{name:"10:00",exact:true}).first(),touch);
  await act(frame.getByRole("button",{name:"Continue",exact:true}),touch);
  await frame.getByText("Review Your Booking",{exact:true}).waitFor();
  const selected = new URL(frame.url()).searchParams;
  assert.equal(selected.get("employee_id"),"7");
  assert.equal(selected.get("start_utc"),"2027-01-30T18:00:00.000Z");
  await act(frame.getByRole("button",{name:"Confirm & Continue"}),touch);
  await frame.getByRole("button",{name:"Add Another Service"}).waitFor();
}
async function select(frame, touch, index, early = false) {
  await act(frame.getByRole("button",{name:/check availability/i}),touch);
  const mobile = await frame.evaluate(()=>innerWidth<600);
  const calendar=frame.locator(".MuiDialog-paper");
  const timeScope=mobile?frame.getByRole("dialog",{name:"Choose a time"}):calendar;
  await act(timeScope.locator('button[title="2 providers available at this time"]').nth(index*2),touch);
  const providerScope=mobile?frame.getByRole("dialog",{name:"Choose a provider"}):calendar;
  await act(providerScope.getByRole("button",{name:"Select",exact:true}).nth(index),touch);
  if (!baseline) {
    const actions = frame.getByRole("button", {name: early ? "+ Add Another Service" : "Continue", exact:true});
    await act(actions,touch);
    if (early) return;
  }
  await frame.getByText("Review Your Booking",{exact:true}).waitFor();
  const selected = new URL(frame.url()).searchParams;
  assert.equal(selected.get("employee_id"),index?"8":"7");
  assert.equal(selected.get("start_utc"),index?"2027-01-30T19:00:00.000Z":"2027-01-30T18:00:00.000Z");
  await act(frame.getByRole("button",{name:"Confirm & Continue"}),touch);
  await frame.getByRole("button",{name:"Add Another Service"}).waitFor();
}
async function journey(browser, mode, [width,height]) {
  const touch = width<600;
  const variant = [process.env.BOOKING_REPEAT === "1" && "back",process.env.BOOKING_RESELECT === "1" && "reselect",process.env.BOOKING_EXPIRE === "1" && "expired",process.env.BOOKING_AUTH === "1" && "auth",process.env.BOOKING_CLASSIC_BASKET === "1" && "basket"].filter(Boolean).join("-");
  const name = `${browser.browserType().name()}-${mode}-${width}${variant?"-"+variant:""}`;
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,timezoneId:width===390?"Europe/London":"America/Toronto",locale:"en-US"});
  const page=await context.newPage();page.setDefaultTimeout(12000);
  const errors=[];
  const consoleErrors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{if(message.type()==="error") consoleErrors.push(message.text().split("\n")[0]);});
  try {
    await setup(page);
    if(mode==="manager" || mode==="client-packages") {
      await page.goto(custom + (mode==="manager" ? "/fixture/manager-settings" : "/fixture/client-packages"));
      if(mode==="manager") {
        const toggle=page.getByRole("checkbox",{name:"Enable recurring appointments for package holders"});
        await toggle.waitFor();
        assert.equal(await toggle.isChecked(),false);
        await screenshot(page,`manager-recurring-${name}-off`);
        await act(toggle,touch);
        const maximum=page.getByLabel("Maximum appointments per series");
        assert.equal(await maximum.inputValue(),"10");
        await maximum.fill("12");
        await screenshot(page,`manager-recurring-${name}-enabled`);
      } else {
        await page.getByRole("button",{name:"Schedule Recurring Sessions"}).waitFor();
        await screenshot(page,`client-packages-${name}`);
        await act(page.getByRole("button",{name:"Schedule Recurring Sessions"}),touch);
        await page.getByRole("button",{name:/check availability/i}).waitFor();
        assert.equal(new URL(page.url()).searchParams.get("client_package_id"),"501");
      }
      assert.deepEqual(errors,[]);
      console.log("PASS recurring entry",name);
      return;
    }
    const entry = mode==="direct"?custom+"/book?service_id=12":mode==="individual"?custom+"/services/12/employees/7":mode==="classic-custom"?custom+"/?page=services-classic":mode==="classic-slug"?app+"/fixture?page=services-classic":mode==="next-slug"?outer+"/fixture/services":mode==="next-alias"?alias+"/fixture/services":outer+"/services";
    await page.goto(entry);
    const direct=mode==="direct"||mode==="individual";
    let frame=direct?page.mainFrame():await openService(page,mode,process.env.BOOKING_SELECTION_P1 === "1" && process.env.BOOKING_P1_SERVICES === "single" ? 2 : 0,touch);
    if (process.env.BOOKING_SELECTION_P1 === "1" && !direct) {
      const services = process.env.BOOKING_P1_SERVICES === "three" ? [0,1,2] : process.env.BOOKING_P1_SERVICES === "single" ? [2] : [0,2];
      const saved=[];
      for (let index=0; index<services.length; index++) {
        if (index) frame=await openService(page,mode,services[index],touch);
        await act(frame.getByRole("button",{name:/check availability/i}),touch);
        const mobile=await frame.evaluate(()=>innerWidth<600);
        const calendar=frame.locator(".MuiDialog-paper");
        const timeScope=mobile?frame.getByRole("dialog",{name:"Choose a time"}):calendar;
        await timeScope.locator('button[title="2 providers available at this time"]').first().waitFor();
        assert.equal(await frame.getByRole("button",{name:"Continue",exact:true}).count(),0);
        await screenshot(page,`p1-${name}-${index}-calendar`);
        if (index) {
          if (mobile) {
            await act(timeScope.getByRole("button",{name:"Close available times"}),touch);
            await timeScope.waitFor({state:"hidden"});
          }
          await frame.getByRole("button",{name:"Review Basket",exact:true}).waitFor();
          await screenshot(page,`p1-${name}-${index}-basket-without-current`);
          if(mobile) await act(frame.getByRole("button",{name:"Select a time",exact:true}),touch);
        }
        await act(timeScope.locator('button[title="2 providers available at this time"]').nth(index*4),touch);
        const providerScope=mobile?frame.getByRole("dialog",{name:"Choose a provider"}):calendar;
        await act(providerScope.getByRole("button",{name:"Select",exact:true}).nth(mode.startsWith("next") && index%2 ? 1 : 0),touch);
        if(mobile) await timeScope.waitFor({state:"hidden"});
        const forward=frame.getByRole("button",{name:"Continue",exact:true});
        await forward.waitFor();
        if (mobile) await page.waitForTimeout(400); // Capture the settled slide animation.
        assert.equal(await forward.count(),1);
        assert.equal(await frame.getByRole("button",{name:"Continue to Review",exact:true}).count(),0);
        assert.equal(await frame.getByRole("button",{name:"Review Basket",exact:true}).count(),0);
        if(index) {
          const summary=(mobile?frame.getByRole("dialog",{name:"Selected appointment"}):calendar).locator("details > summary").last();
          assert.equal(await summary.locator("..").getAttribute("open"),null);
          if (mobile) assert.ok(await summary.evaluate(element => {
            const rect=element.getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= innerHeight + 1;
          }),"Collapsed basket must fit in the selected-appointment drawer");
          if (mobile) {
            const rect=await summary.boundingBox();
            assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= height + 1,"Collapsed basket must also fit in the outer viewport");
          }
          await screenshot(page,`p1-${name}-${index}-collapsed`);
          await act(summary,touch);
          await screenshot(page,`p1-${name}-${index}-expanded`);
          await act(summary,touch);
        } else await screenshot(page,`p1-${name}-selected`);
        if(index<services.length-1) {
          await act(frame.getByRole("button",{name:"+ Add Another Service",exact:true}),touch);
          const items=await savedCatalogueCart(page,mode);
          assert.equal(items.length,index+1);
          for(const prior of saved) assert.deepEqual(items.find(item=>item.id===prior.id),prior);
          saved.push(items.at(-1));
          await page.clock.setFixedTime(new Date(fixed.getTime()+(index+1)*60000));
          await screenshot(page,`p1-${name}-${index}-catalog`);
        } else {
          await act(forward,touch);
          await frame.getByText("Review Your Booking",{exact:true}).waitFor();
          const expectedId=12+services[index];
          assert.equal(new URL(frame.url()).searchParams.get("service_id"),String(expectedId));
          await screenshot(page,`p1-${name}-review`);
          await act(frame.getByRole("button",{name:"Confirm & Continue"}),touch);
          await frame.getByRole("button",{name:"Add Another Service",exact:true}).waitFor();
          const items=await cart(frame);
          assert.equal(items.length,services.length);
          for(const prior of saved) assert.deepEqual(items.find(item=>item.id===prior.id),prior);
          assert.deepEqual(items.map(item=>Number(item.service_id)).sort((a,b)=>a-b),services.map(item=>item+12).sort((a,b)=>a-b));
          const expectedTotal=services.reduce((sum,i)=>sum+[260,240,40][i],0);
          assert.equal(items.reduce((sum,item)=>sum+Number(item.price),0),expectedTotal);
          await frame.getByText(`CA$${expectedTotal.toFixed(2)}`,{exact:true}).first().waitFor();
          await screenshot(page,`p1-${name}-checkout-${expectedTotal}`);
          if (process.env.BOOKING_P1_CAPTURE === "1") {
            const guestName=frame.locator('input[name="name"]');
            if (await guestName.isVisible()) {
              await guestName.fill("Synthetic Client");
              await frame.getByLabel("Your email").fill("fixture@example.test");
            }
            await act(frame.getByRole("button",{name:"Pay & Book",exact:true}),touch);
            await frame.waitForFunction(()=>Boolean(sessionStorage.getItem("fixture_hosted_payload")));
            const payload=await frame.evaluate(()=>JSON.parse(sessionStorage.getItem("fixture_hosted_payload")));
            assert.equal(payload.items.length,items.length);
            assert.ok(payload.items.every(line=>items.some(item=>line.service_id===Number(item.service_id) && line.artist_id===Number(item.artist_id) && line.start_utc===item.start_utc && line.timezone===item.timezone)));
            assert.equal(payload.items.reduce((sum,line)=>sum+line.line_price,0),expectedTotal);
            fs.writeFileSync(path.join(evidence,`payload-${name}-${expectedTotal}.json`),JSON.stringify({items:payload.items,currency:payload.currency,policy:payload.policy},null,2));
          }
          console.log("PASS P1",JSON.stringify({name,total:expectedTotal,items:items.map(({service_id,artist_id,start_utc,timezone,hold_started_at,price})=>({service_id,artist_id,start_utc,timezone,hold_started_at,price}))}));
        }
      }
      assert.deepEqual(errors,[]);
      return;
    }
    if(process.env.BOOKING_RECURRING === "1" && !direct) {
      await act(frame.getByRole("button",{name:/check availability/i}),touch);
      const mobile = await frame.evaluate(()=>innerWidth<600);
      const calendar=frame.locator(".MuiDialog-paper");
      const timeScope=mobile?frame.getByRole("dialog",{name:"Choose a time"}):calendar;
      await act(timeScope.locator('button[title="2 providers available at this time"]').first(),touch);
      const providerScope=mobile?frame.getByRole("dialog",{name:"Choose a provider"}):calendar;
      await act(providerScope.getByRole("button",{name:"Select",exact:true}).first(),touch);
      if (mobile) {
        await frame.getByRole("dialog",{name:"Choose a time"}).waitFor({state:"hidden"});
        await frame.getByRole("dialog",{name:"Selected appointment"}).waitFor({state:"visible"});
      }
      await screenshot(page,`recurring-${name}-actions`);
      await act(frame.getByRole("button",{name:"Repeat Appointment"}),touch);
      const packageChoice=frame.getByLabel("Choose package");
      await act(packageChoice,touch);
      await packageChoice.selectOption("501");
      await screenshot(page,`recurring-${name}-configuration`);
      await act(frame.getByRole("button",{name:"Check Availability",exact:true}).last(),touch);
      await frame.getByText("Review requested appointments").waitFor();
      await screenshot(page,`recurring-${name}-partial`);
      const choice=frame.getByLabel("Appointment choice").nth(1);
      await act(choice,touch);
      await choice.selectOption("0");
      await act(frame.getByRole("button",{name:"Add 2 appointments to basket"}),touch);
      const items=await cart(frame);
      assert.equal(items.length,2);
      assert.ok(items.every(item=>item.client_package_id===501 && item.recurrence_token));
      assert.equal(items[0].hold_started_at,items[1].hold_started_at);
      await screenshot(page,`recurring-${name}-basket`);
      await act(frame.getByRole("button",{name:"Review Basket",exact:true}).first(),touch);
      await frame.getByText("Your Basket",{exact:true}).waitFor();
      await screenshot(page,`recurring-${name}-review`);
      await act(frame.getByRole("button",{name:"Proceed to checkout"}),touch);
      await frame.getByRole("button",{name:"Add Another Service"}).waitFor();
      assert.deepEqual((await cart(frame)).map(x=>x.recurrence_token).sort(),items.map(x=>x.recurrence_token).sort());
      await screenshot(page,`recurring-${name}-checkout`);
      assert.deepEqual(errors,[]);
      console.log("PASS recurring basket",name);
      return;
    }
    if(process.env.BOOKING_EARLY_SAME === "1" && !direct) {
      assert.equal((await cart(frame)).length,0);
      await select(frame,touch,0,true);
      const first=(await savedCatalogueCart(page,mode))[0];
      await page.clock.setFixedTime(new Date(fixed.getTime()+180000));
      frame=await openService(page,mode,0,touch);
      await select(frame,touch,1);
      const items=await cart(frame);
      assert.equal(items.length,2);
      assert.ok(items.every(item=>item.service_id===12));
      assert.deepEqual(items.find(item=>item.artist_id===7),first);
      assert.equal(items.find(item=>item.artist_id===8).hold_started_at,new Date(fixed.getTime()+180000).toISOString());
      await screenshot(page,`early-same-${name}-checkout`);
      console.log("PASS early same service",name);
      return;
    }
    if(process.env.BOOKING_EARLY === "1" && !direct) {
      await select(frame,touch,0,true);
      const first = (await savedCatalogueCart(page,mode))[0];
      assert.equal(first.start_utc,"2027-01-30T18:00:00.000Z");
      assert.equal(first.hold_duration_minutes,10);
      await screenshot(page,`early-${name}-saved`);
      await page.clock.setFixedTime(new Date(fixed.getTime()+180000));
      await page.locator('iframe[title="Service booking"],iframe[title="Salon booking"]').waitFor({state:"detached"});
      frame=await openService(page,mode,1,touch);
      await select(frame,touch,1);
      const items=await cart(frame);
      assert.equal(items.length,2);
      assert.deepEqual(items.find(x=>x.service_id===12),first);
      assert.equal(items.find(x=>x.service_id===13).hold_started_at,new Date(fixed.getTime()+180000).toISOString());
      await screenshot(page,`early-${name}-checkout`);
      if(process.env.BOOKING_EARLY_EXPIRE === "1") {
        await page.clock.setFixedTime(new Date(fixed.getTime()+660000));
        await frame.getByText("A selection expired.",{exact:false}).waitFor();
        const remaining = await cart(frame);
        assert.equal(remaining.length,1);
        assert.equal(remaining[0].service_id,13);
        assert.equal(remaining[0].hold_started_at,new Date(fixed.getTime()+180000).toISOString());
        await screenshot(page,`early-${name}-one-expired`);
      }
      console.log("PASS early basket",name);
      return;
    }
    if(mode==="individual") await selectIndividual(frame,touch);
    else await select(frame,touch,0);
    await act(frame.getByRole("button",{name:"Add-on(s)"}),touch);
    await act(frame.getByRole("checkbox").last(),touch);
    await act(frame.getByRole("button",{name:"Done",exact:true}),touch);
    if (process.env.BOOKING_AUTH === "1") await frame.locator('input[value="Synthetic Client"]').waitFor();
    const first=(await cart(frame))[0];
    assert.equal(first.service_id,12); assert.equal(first.start_utc,"2027-01-30T18:00:00.000Z");
    assert.equal(first.timezone,"America/Vancouver"); assert.deepEqual(first.addon_ids,[88]);
    await screenshot(page,`${baseline?"before":"after"}-${name}-first-checkout`);
    if (process.env.BOOKING_REPEAT === "1") {
      await page.clock.setFixedTime(new Date(fixed.getTime()+60000));
      await act(frame.getByRole("button",{name:"Back",exact:true}),touch);
      await frame.getByText("Review Your Booking",{exact:true}).waitFor();
      await act(frame.getByRole("button",{name:"Confirm & Continue"}),touch);
      await frame.getByRole("button",{name:"Add Another Service"}).waitFor();
      const repeated=await cart(frame);
      if(baseline) { assert.equal(repeated.length,1); console.log("BASELINE REPEAT",JSON.stringify({previous:first.hold_started_at,after:repeated[0].hold_started_at,previousAddons:first.addon_ids,afterAddons:repeated[0].addon_ids})); return; }
      assert.deepEqual(repeated,[first]);
    }
    if (!baseline && mode.startsWith("classic")) {
      // Defensive messages must not dismiss a legitimate booking.
      await page.evaluate(() => {
        const frame = document.querySelector('iframe[title="Service booking"]');
        const href = location.pathname.startsWith("/fixture") ? "/fixture/services" : "/services";
        for (const [source, origin, destination] of [
          [window, location.origin, href],
          [frame.contentWindow, "https://untrusted.invalid", href],
          [frame.contentWindow, location.origin, "/other-tenant/services"],
          [frame.contentWindow, location.origin, "//untrusted.invalid/services"],
        ]) window.dispatchEvent(new MessageEvent("message", {source,origin,data:{type:"schedulaa:transactional-navigate",href:destination}}));
      });
      assert.equal(await page.locator('iframe[title="Service booking"]').count(),1);
    }
    const addButton=frame.getByRole("button",{name:"Add Another Service"});
    if(process.env.BOOKING_RESELECT === "1" && !touch) await addButton.dblclick();
    else await act(addButton,touch);
    if (baseline && mode.startsWith("classic")) {
      await page.waitForTimeout(600);
      assert.equal(await page.locator('iframe[title="Service booking"]').count(),1);
      assert.deepEqual(await cart(frame),[first]);
      const messages=await page.evaluate(()=>window.navigationMessages);
      assert.equal(messages.at(-1)?.sourceMatches,true);
      await screenshot(page,`before-${name}-no-navigation`);
      console.log("BASELINE REPRODUCED",JSON.stringify({name,messages,cartPreserved:true,errors}));
      return;
    }
    await page.locator('iframe[title="Service booking"],iframe[title="Salon booking"]').waitFor({state:"detached"});
    if(mode.startsWith("next")) {
      const expected=mode==="next-custom"?"/services":"/fixture/services";
      await page.waitForURL(url=>url.pathname===expected||url.pathname==="/services");
      if(baseline && mode==="next-alias") {
        await page.waitForLoadState();
        assert.equal(new URL(page.url()).pathname,"/services");
        await screenshot(page,`before-${name}-incorrect-tenant-path`);
        console.log("BASELINE ALIAS REPRODUCED",JSON.stringify({name,expected,actual:new URL(page.url()).pathname}));return;
      }
      assert.equal(new URL(page.url()).pathname,expected);
    }
    await page.getByRole("dialog").waitFor({state:"hidden"});
    await page.getByRole("button",{name:mode.startsWith("next")?"Book haircut":"View & Book"}).first().waitFor();
    await screenshot(page,`after-${name}-catalog`);
    await page.clock.setFixedTime(new Date(fixed.getTime()+(process.env.BOOKING_EXPIRE === "1" ? 11 : 1)*60000));
    if(process.env.BOOKING_RESELECT === "1") {
      frame=await openService(page,mode,0,touch);
      await select(frame,touch,0);
      assert.deepEqual(await cart(frame),[first]);
      await act(frame.getByRole("button",{name:"Add Another Service"}),touch);
      await page.locator('iframe[title="Service booking"]').waitFor({state:"detached"});
    }
    frame=await openService(page,mode,1,touch);
    await select(frame,touch,1);
    let items=await cart(frame);
    if(process.env.BOOKING_EXPIRE === "1") {
      await frame.getByText(/hold window expired/i).waitFor();
      items=await cart(frame);
      assert.equal(items.length,1);assert.equal(items[0].service_id,13);
      console.log("PASS EXPIRED",JSON.stringify({name,remaining:items[0].service_id}));return;
    }
    assert.equal(items.length,2);assert.deepEqual(items.find(item=>item.service_id===12),first);
    assert.equal(items.find(item=>item.service_id===13).start_utc,"2027-01-30T19:00:00.000Z");
    assert.equal(items.find(item=>item.service_id===13).timezone,"America/Toronto");
    await frame.getByText("CA$190.00",{exact:true}).first().waitFor();
    await frame.getByText(/09:00/).first().waitFor();
    await screenshot(page,`after-${name}-two-services`);
    if(mode.startsWith("next")) {
      await act(frame.getByRole("button",{name:"Add Another Service"}),touch);
      await act(page.getByRole("link",{name:"Basket",exact:true}),touch);
      const basket=await (await page.locator('iframe[title="Basket"]').elementHandle()).contentFrame();
      await basket.getByText("Signature haircut & style",{exact:true}).first().waitFor();
      await basket.getByText("Scalp treatment",{exact:true}).first().waitFor();
      assert.deepEqual(await cart(basket),items);
      await page.waitForFunction(() => {
        const iframe=document.querySelector('iframe[title="Basket"]');
        return iframe?.getAttribute("aria-busy")==="false" && getComputedStyle(iframe).opacity==="1";
      });
      await screenshot(page,`after-${name}-basket`);
      await page.reload();
      const reloaded=await (await page.locator('iframe[title="Basket"]').elementHandle()).contentFrame();
      await reloaded.getByText("Scalp treatment",{exact:true}).first().waitFor();
      assert.deepEqual(await cart(reloaded),items);
      await act(reloaded.getByRole("button",{name:"Proceed to checkout"}),touch);
      await reloaded.getByRole("button",{name:"Add Another Service"}).waitFor();
      assert.deepEqual(await cart(reloaded),items);
      await act(reloaded.getByRole("button",{name:"Add Another Service"}),touch);
      await page.getByRole("button",{name:"Book haircut"}).waitFor();
    }
    if (process.env.BOOKING_CLASSIC_BASKET === "1") {
      await act(frame.getByRole("button",{name:"Add Another Service"}),touch);
      await page.locator('iframe[title="Service booking"]').waitFor({state:"detached"});
      const basketPath=mode==="classic-slug"?app+"/fixture/basket":custom+"/basket";
      await page.goto(basketPath);
      const basket=page.mainFrame();
      await basket.getByText("Signature haircut & style",{exact:true}).first().waitFor();
      await basket.getByText("Scalp treatment",{exact:true}).first().waitFor();
      assert.deepEqual(await cart(basket),items);
      await act(basket.getByRole("button",{name:"Proceed to checkout"}),touch);
      await basket.getByRole("button",{name:"Add Another Service"}).waitFor();
      await act(basket.getByRole("button",{name:"Add Another Service"}),touch);
      await page.getByRole("button",{name:"View & Book"}).first().waitFor();
      assert.deepEqual(await cart(page.mainFrame()),items);
    }
    assert.deepEqual(errors,[]);
    // Both messages were reproduced on the unchanged candidate during Basket
    // checkout: existing dialog markup and a safely rejected initial frame post.
    const unexpectedConsoleErrors = consoleErrors.filter(message =>
      !(message.startsWith("Warning: validateDOMNesting(...):") && message.includes("<h6> h2")) &&
      ![
        "Unable to post message to http://app.localhost. Recipient has origin http://salon-fixture.test.",
        "Unable to post message to http://app.localhost. Recipient has origin http://alias-fixture.test.",
      ].includes(message));
    assert.deepEqual(unexpectedConsoleErrors,[]);
    console.log("PASS",JSON.stringify({name,items:items.map(({service_id,artist_id,start_utc,timezone,hold_started_at,addon_ids,price})=>({service_id,artist_id,start_utc,timezone,hold_started_at,addon_ids,price})),errors,consoleErrors:[...new Set(consoleErrors)]}));
  } catch(error) { await screenshot(page,`failure-${name}`).catch(()=>{}); console.log("FAIL",JSON.stringify({name,error:String(error.message),errors,consoleErrors:[...new Set(consoleErrors)],url:page.url()})); throw error; }
  finally {await context.close();}
}
(async()=>{
  fs.mkdirSync(evidence,{recursive:true});
  let failures=0;
  for(const [name,engine] of [["chromium",chromium],["webkit",webkit]]) {
    if(process.env.BOOKING_ENGINE && name!==process.env.BOOKING_ENGINE) continue;
    const browser=await engine.launch({headless:true});
    try {
      for(const mode of (process.env.BOOKING_MODES||"classic-custom,classic-slug,next-custom,next-slug,next-alias,direct,individual").split(",")) {
        for(const size of dimensions.filter(([width])=>!process.env.BOOKING_WIDTHS||process.env.BOOKING_WIDTHS.split(",").includes(String(width)))) {
          try {await journey(browser,mode,size);}catch{failures++;}
        }
      }
    } finally {await browser.close();}
  }
  if(failures)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;});
