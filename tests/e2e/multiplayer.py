"""Browser-Test: Moderation und mehrere Teilnehmende spielen eine ganze Partie.
Aufruf: python3 tests/e2e/multiplayer.py <basis-url> <szenario> <anzahl> <bilder-ordner>
Babylon.js wird aus node_modules geladen (BJS-Umgebungsvariable), mqtt durch mock-mqtt.js ersetzt."""
import asyncio, sys, os, random
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
BJS = os.environ.get('BJS', '/home/claude/bjs/node_modules/babylonjs/babylon.js')
async def main(base, sc, n, out):
    os.makedirs(out, exist_ok=True)
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
        await ctx.route('**/mqtt.min.js', lambda r: r.fulfill(path=os.path.join(HERE, 'mock-mqtt.js'), content_type='application/javascript'))
        if os.environ.get('NO3D'): await ctx.route('**/babylon.js', lambda r: r.abort())
        else: await ctx.route('**/babylon.js', lambda r: r.fulfill(path=BJS, content_type='application/javascript'))
        def watch(pg, name):
            pg.on('pageerror', lambda e: errors.append(name + ': ' + str(e)))
            pg.on('console', lambda m: errors.append(name + ': ' + m.text) if m.type == 'error' else None)
        host = await ctx.new_page(); watch(host, 'host')
        await host.goto(base + '/index.html?host=1&sc=' + sc)
        await host.wait_for_function("window.__opk && window.__opk.S")
        code = await host.evaluate("window.__opk.S.code")
        players = []
        for i in range(n):
            pg = await ctx.new_page(); await pg.set_viewport_size({'width': 390, 'height': 844}); watch(pg, 'p%d' % i)
            # jedes Handy hat in Wirklichkeit eigenen Speicher: Identität je Tab trennen
            await pg.add_init_script("(()=>{const id='%d',f=k=>k.indexOf('opk_me_')===0?k+'#'+id:k,P=Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem;P.getItem=function(k){return g.call(this,f(k));};P.setItem=function(k,v){return s.call(this,f(k),v);};P.removeItem=function(k){return r.call(this,f(k));};})()" % i)
            await pg.goto(base + '/index.html?lobby=' + code)
            try:
                await pg.wait_for_selector('#nm', timeout=15000)
            except Exception:
                print('Spieler', i, 'sieht:', (await pg.inner_text('#app'))[:400]); raise
            await pg.fill('#nm', 'Spieler%d' % i); await pg.click('[data-a=join]')
            players.append(pg)
        await host.wait_for_function("window.__opk.S.order.length >= %d" % n, timeout=15000)
        await host.click('[data-a=h_start]'); await host.wait_for_timeout(600)
        for pg in players:
            await pg.wait_for_selector('[data-a=ready]'); await pg.click('[data-a=ready]')
        await host.wait_for_timeout(500)
        rnd = random.Random(4)
        rounds = await host.evaluate("Engine.sc(window.__opk.S).ROUNDS")
        for R in range(1, rounds + 1):
            await host.click('[data-a=h_round]'); await host.wait_for_timeout(400)
            await host.click('[data-a=h_aktion]'); await host.wait_for_timeout(600)
            for i, pg in enumerate(players):
                await pg.wait_for_selector('[data-a=send]')
                cards = await pg.query_selector_all('.acard')
                if cards:
                    await cards[rnd.randrange(len(cards))].click()
                    tg = await pg.query_selector_all('.acard.sel [data-a=tgt]')
                    if tg: await tg[rnd.randrange(len(tg))].click()
                halt = await pg.query_selector_all('[data-a=halt]')
                if halt: await halt[rnd.randrange(len(halt))].click()
                lv = await pg.query_selector_all('[data-a=live]')
                if lv and R >= 3: await lv[0].click()
                await pg.click('[data-a=send]')
                if R == 3 and i < 2: await pg.screenshot(path=os.path.join(out, 'spieler%d_aktion.png' % i), full_page=True)
            await host.wait_for_timeout(700)
            await host.click('[data-a=h_resolve]'); await host.wait_for_timeout(1500)
            if R in (3, rounds): await host.screenshot(path=os.path.join(out, 'host_runde%d.png' % R))
        await host.click('[data-a=h_end]'); await host.wait_for_timeout(2500)
        await host.screenshot(path=os.path.join(out, 'host_ende.png'), full_page=True)
        await players[0].wait_for_timeout(800); await players[0].screenshot(path=os.path.join(out, 'spieler0_ende.png'), full_page=True)
        st = await host.evaluate("({u:Engine.total(window.__opk.S),o:Engine.outcome(window.__opk.S).titel,n:window.__opk.S.order.length,sub:window.__opk.S.hist.length})")
        print('Ergebnis:', st)
        await b.close()
    print('\n'.join(errors) if errors else 'Keine Fehler in Konsole und Seiten.')
    sys.exit(1 if errors else 0)
a = sys.argv
asyncio.run(main(a[1], a[2], int(a[3]), a[4]))
