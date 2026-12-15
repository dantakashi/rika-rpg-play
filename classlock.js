/* 生徒のゲームの入口（全ゲーム共通・2026-12-15 本人。10-23〜24 の「授業中のパスワード」を入れかえた）
   本人「他校に公開するからパスワードブロックは解除。その代わり平日の8〜16時に授業中は許可を得てからって10分おきに表示する。
         アクセス自体にパスワードが必要。教師用パスワードでパスワードは見れるように。まなびポータルからは直通」
   1) 入るためのパスワード: はじめて開く端末では聞く。次のどれかなら聞かない（どれも localStorage。同じ dantakashi.github.io の中で共通）
        gg_portal='1'      まなびポータルを開いたことがある端末（ポータルの index.html が書く）
        issei-t=T_HASH     まとめサイトで先生用のパスワードを通した端末
        gg_access=A_HASH   入るためのパスワードを一度通した端末
      パスワードの原文はこのファイルに無い（ハッシュだけ）。先生は、まとめサイトの「使い方」で先生用パスワードを入れると見られる
   2) 授業中の知らせ: 平日（月〜金・祝日と夏冬春の休みを除く）の 8:00〜16:00（日本時間）に開いていると、
      「授業中は、先生の許可を得てから使いましょう」を出す。「わかりました」で消える。10分たつと、また出る（gg_notice_at に時刻。どのゲームでも共通）
   時刻はページのサーバー（GitHub Pages）の Date を使う。取れないときは端末の時計を使う（知らせは鍵ではないので、開けなくはしない）
   file:// と localhost は開発用で何も出さない。?ggnow=2026-12-16T09:00 を付けると、その日本時間として全部の動きを試せる
   window.ggLocked＝画面が出ている間 true（グラマー・ガードは戦いを止める）。window.GG_LOCK が先にあれば何もしない
   作る道具: C:/dev/class-live/_issei/make_classlock.py（classlock.tpl.js から作って、開発と公開の両方へ入れる。手で直さない） */
(function(){
  if (typeof window === 'undefined' || window.GG_LOCK) return;
  var PERIODS = [[1,530,580],[2,590,640],[3,650,700],[4,710,760],[0,760,795],[5,820,870],[6,880,930]]; // [何時間目, 始まり(分), 終わり(分)]＝日本時間の0時からの分
  var VAC = [[7,18,8,28],[12,26,1,7],[3,25,4,5]]; // 休み [始まりの月,日, 終わりの月,日]（終わりの日も休み・年をまたいでよい）
  var WD = ['S','M','T','W','T','F','S']; // 日〜土の英語の頭文字
  var DAY = 864e5, base = null, failed = false, timer = 0, dev = false, el = null;
  function jst(ms){ var d = new Date(ms + 9*36e5); return {y:d.getUTCFullYear(), m:d.getUTCMonth()+1, d:d.getUTCDate(), wd:d.getUTCDay(), min:d.getUTCHours()*60+d.getUTCMinutes(), hh:d.getUTCHours(), mm:d.getUTCMinutes()}; }
  // 祝日（固定の日・ハッピーマンデー・春分/秋分の式・振替休日・国民の休日）
  function nthMon(y, m, n){ var f = new Date(Date.UTC(y, m-1, 1)).getUTCDay(); return 1 + ((8 - f) % 7) + (n-1)*7; }
  function shunbun(y){ return Math.floor(20.8431 + 0.242194*(y-1980) - Math.floor((y-1980)/4)); }
  function shuubun(y){ return Math.floor(23.2488 + 0.242194*(y-1980) - Math.floor((y-1980)/4)); }
  function hol0(y, m, d){
    var md = m*100 + d;
    if(md===101||md===211||md===223||md===429||md===503||md===504||md===505||md===811||md===1103||md===1123) return true;
    if((m===1 && d===nthMon(y,1,2)) || (m===7 && d===nthMon(y,7,3)) || (m===9 && d===nthMon(y,9,3)) || (m===10 && d===nthMon(y,10,2))) return true;
    if((m===3 && d===shunbun(y)) || (m===9 && d===shuubun(y))) return true;
    return false;
  }
  function ymd(t){ var p = new Date(t); return [p.getUTCFullYear(), p.getUTCMonth()+1, p.getUTCDate(), p.getUTCDay()]; }
  function holiday(y, m, d){
    if(hol0(y, m, d)) return true;
    var t = Date.UTC(y, m-1, d), k = t - DAY, a;
    for(var i=0;i<7;i++){ a = ymd(k); if(!hol0(a[0], a[1], a[2])) break; if(a[3]===0) return true; k -= DAY; } // 振替休日（日曜の祝日のあと、祝日でない最初の日）
    var b = ymd(t - DAY), c = ymd(t + DAY);
    if(ymd(t)[3]!==0 && hol0(b[0], b[1], b[2]) && hol0(c[0], c[1], c[2])) return true; // 国民の休日（祝日にはさまれた日）
    return false;
  }
  function vacation(m, d){ var x = m*100 + d; for(var i=0;i<VAC.length;i++){ var s = VAC[i][0]*100 + VAC[i][1], e = VAC[i][2]*100 + VAC[i][3]; if(s<=e ? (x>=s && x<=e) : (x>=s || x<=e)) return true; } return false; }
  function periodOf(min){ for(var i=0;i<PERIODS.length;i++){ if(min>=PERIODS[i][1] && min<PERIODS[i][2]) return PERIODS[i]; } return null; }
  var T_HASH = 'fbbb0aae02e03d57f924319b989aab6fe426fc3afb46fa0a2928a4e1c6d65a27', A_HASH = '7399dd1f3a2f0aa2ab60284668e2c99ed8a193f58918e8465a285ae24c4df513', NOTICE_MS = 10*60*1000, FROM = 480, TO = 960; // 8:00〜16:00
  function pad2(n){ return (n<10?'0':'')+n; }
  function now(){ return base ? base.utc + (performance.now() - base.perf) : null; }
  function norm(s){ s = String(s||''); try{ s = s.normalize('NFKC'); }catch(e){} return s.replace(/\s+/g,'').toLowerCase(); }
  function ls(k){ try{ return localStorage.getItem(k)||''; }catch(e){ return ''; } }
  function schoolDay(j){ return j.wd>=1 && j.wd<=5 && !holiday(j.y, j.m, j.d) && !vacation(j.m, j.d); }
  function accessOk(){ return ls('gg_portal')==='1' || ls('issei-t')===T_HASH || ls('gg_access')===A_HASH; }
  function judge(){
    var t = now(), j = t==null ? null : jst(t);
    var inTime = !!j && schoolDay(j) && j.min>=FROM && j.min<TO;
    var last = +ls('gg_notice_at') || 0;
    return {j:j, t:t, needAccess:!accessOk(), inTime:inTime, needNotice:inTime && !(t - last >= 0 && t - last < NOTICE_MS)};
  }
  // サーバーの時刻（同じページへの HEAD の Date）。端末の時計は使わない
  function sync(done){
    var p0 = performance.now(), url = location.href.split('#')[0].split('?')[0] + '?ggt=' + Math.random().toString(36).slice(2);
    fetch(url, {method:'HEAD', cache:'no-store'}).then(function(r){
      var h = r.headers.get('Date'), ms = h ? Date.parse(h) : NaN; if(!isFinite(ms)) throw new Error('no date');
      base = {utc: ms + 500, perf: performance.now()}; failed = false; done && done(true);
    }).catch(function(){ if(!base) failed = true; done && done(false); });
  }
  function sha256(s){ return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function(b){ return Array.prototype.map.call(new Uint8Array(b), function(x){ return ('0'+x.toString(16)).slice(-2); }).join(''); }); }
  var CSS = '#gglock{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;padding:18px;background:radial-gradient(circle at 50% 30%,#2b3550f2,#0d1220f7);color:#fff;font-family:system-ui,-apple-system,"Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif;box-sizing:border-box}'+
    '#gglock.on{display:flex}'+
    '#gglock .card{width:min(440px,100%);background:#fffaf0;color:#2d261c;border-radius:18px;padding:22px 20px 18px;box-shadow:0 18px 40px #0009;text-align:center;box-sizing:border-box}'+
    '#gglock .ic{font-size:40px;line-height:1}'+
    '#gglock h2{margin:8px 0 6px;font-size:21px;font-weight:900;color:#2d261c;line-height:1.4}'+
    '#gglock p{margin:0 0 12px;font-size:14px;line-height:1.6;color:#5d5345}'+
    '#gglock input{width:100%;box-sizing:border-box;font:900 22px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:2px;text-align:center;padding:10px 12px;border-radius:12px;border:3px solid #d8ccb4;background:#fff;color:#2d261c;outline:none}'+
    '#gglock input:focus{border-color:#3f6fd8}'+
    '#gglock button{margin-top:12px;width:100%;padding:12px;border:0;border-radius:12px;background:#3f6fd8;color:#fff;font-size:17px;font-weight:900;box-shadow:0 3px 0 #2a4ea3;cursor:pointer}'+
    '#gglock .er{min-height:20px;margin-top:8px;font-size:13px;font-weight:800;color:#c0392b}';
  var mode = '';
  function q(id){ return el.querySelector('#'+id); }
  function ui(){
    if(el) return el;
    var st = document.createElement('style'); st.textContent = CSS; (document.head||document.documentElement).appendChild(st);
    el = document.createElement('div'); el.id = 'gglock';
    el.innerHTML = '<div class="card"><div class="ic" id="gglockC"></div><h2 id="gglockH"></h2><p id="gglockT"></p>'+
      '<input id="gglockI" type="password" autocomplete="off" spellcheck="false" maxlength="24" placeholder="パスワード">'+
      '<button id="gglockB" type="button"></button><div class="er" id="gglockE"></div></div>';
    document.body.appendChild(el);
    q('gglockB').onclick = submit;
    q('gglockI').addEventListener('keydown', function(e){ if(e.key==='Enter'){ e.preventDefault(); submit(); } });
    return el;
  }
  function show(m){
    ui(); window.ggLocked = true;
    var I = q('gglockI');
    if(mode !== m || !el.classList.contains('on')){
      mode = m; q('gglockE').textContent = ''; I.value = '';
      if(m === 'access'){
        q('gglockC').textContent = '\uD83D\uDD11'; q('gglockH').textContent = 'パスワードが要ります';
        q('gglockT').textContent = 'このアプリを使うには、パスワードが要ります。先生から聞いたパスワードを入れてください。';
        I.style.display = ''; q('gglockB').textContent = 'ひらく'; try{ setTimeout(function(){ I.focus(); }, 50); }catch(e){}
      } else {
        q('gglockC').textContent = '\uD83C\uDFEB'; q('gglockH').textContent = '授業中は、先生の許可を得てから使いましょう';
        q('gglockT').textContent = '平日の8時から16時までは、10分ごとにこの画面が出ます。';
        I.style.display = 'none'; q('gglockB').textContent = 'わかりました';
      }
    }
    el.classList.add('on');
  }
  function hide(){ window.ggLocked = false; mode = ''; if(el) el.classList.remove('on'); }
  function submit(){
    if(mode === 'notice'){ var t = now(); try{ localStorage.setItem('gg_notice_at', String(Math.floor(t==null ? Date.now() : t))); }catch(e){} check(); return; }
    if(mode !== 'access') return check();
    var I = q('gglockI'), E = q('gglockE'), v = norm(I.value); if(!v) return;
    if(!(window.crypto && crypto.subtle)){ E.textContent = 'このブラウザでは開けません。'; return; }
    sha256('gg-access|' + v).then(function(h){
      if(h === A_HASH){ try{ localStorage.setItem('gg_access', A_HASH); }catch(e){} E.textContent = ''; check(); }
      else { E.textContent = 'パスワードがちがいます。'; if(I.select) I.select(); }
    });
  }
  function check(){
    if(!document.body) return;
    var r = judge();
    if(r.needAccess) show('access'); else if(r.needNotice) show('notice'); else hide();
  }
  function start(){
    var href = String(location.href||''), qs = String(location.search||'');
    dev = href.indexOf('file:')===0 || /^https?:\/\/(localhost|127\.0\.0\.1)/.test(href);
    var mq = qs.match(/[?&]ggnow=(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?/);
    if(dev && mq){ base = {utc: Date.UTC(+mq[1], +mq[2]-1, +mq[3], +mq[4], +mq[5], +(mq[6]||0)) - 9*36e5, perf: performance.now()}; } // 開発用: 日本時間を決めて試す
    else if(dev) return; // 開発用（file:// と localhost）は何も出さない
    window.addEventListener('keydown', function(e){ if(window.ggLocked && !(e.target && e.target.id==='gglockI')){ e.stopPropagation(); if(e.key!=='Tab' && e.key!=='Enter') e.preventDefault(); } }, true);
    function fb(){ if(!base) base = {utc: Date.now(), perf: performance.now()}; check(); } // 時刻が取れないときは端末の時計
    if(!base) sync(function(){ fb(); });
    clearInterval(timer); timer = setInterval(check, 5000);
    setInterval(function(){ if(!dev) sync(function(){ check(); }); }, 10*60*1000);
    document.addEventListener('visibilitychange', function(){ if(!document.hidden && !dev) sync(function(){ check(); }); });
    check();
  }
  function init(){
    if(typeof document==='undefined' || !document.createElement || typeof fetch!=='function' && String(location.href||'').indexOf('file:')!==0) return;
    if(document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }
  window.GG_LOCK = {init:init, judge:judge, holiday:holiday, vacation:vacation, jst:jst, accessOk:accessOk, setBase:function(utc){ base={utc:utc, perf:performance.now()}; }, check:check};
  if(!window.GG_LOCK_MANUAL) init(); // グラマー・ガードは組み立てで GG_LOCK_MANUAL を立てて、Game の後に init する
})();
