/* Prumo Console: vigia (sistema no ar e backup), avisos no celular e segundo código no login.
   Usa as funcoes da central prumo_vigia*, prumo_aviso_*, prumo_2fa_* e prumo_aparelho_esquecer. */
(function(){
  var V = { alvos: [] }, SG = {}, ja = false;
  AO_CARREGAR.push(function(a){ V = a.vigia || { alvos: [] }; SG = a.seguranca || {}; if (!ja) { ja = true; confere().catch(function(){}); } });
  var ic = function(i){ return '<i class="ti ' + i + '" aria-hidden="true"></i>'; };
  var guarda = function(k, v){ try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
  function ha(v){ var m = Math.round((Date.now() - new Date(v).getTime()) / 6e4); return m < 1 ? 'agora' : m < 90 ? 'há ' + m + ' min' : m < 2880 ? 'há ' + Math.round(m / 60) + ' h' : 'há ' + Math.round(m / 1440) + ' dias'; }
  function dura(a, b){ var m = Math.max(1, Math.round((new Date(b || Date.now()) - new Date(a)) / 6e4)); return m < 90 ? m + ' min' : m < 2880 ? (m / 60).toFixed(1).replace('.', ',') + ' h' : Math.round(m / 1440) + ' dias'; }
  function parada(){ return !V.ronda_em || Date.now() - new Date(V.ronda_em).getTime() > 25 * 6e4; }
  var alvo = function(id){ return V.alvos.filter(function(x){ return x.rede_id === id; })[0]; };
  function pill(x){ return !x.ligada ? '<span class="pill off">Vigia desligado</span>' : x.no_ar === true ? '<span class="pill ok">No ar</span>' : x.no_ar === false ? '<span class="pill bad">Fora do ar</span>' : '<span class="pill teste">Aguardando a ronda</span>'; }
  window.vgPill = function(id){ var x = alvo(id); return x ? pill(x) : ''; };

  /* ---------- vigia, dentro de Monitoramento ---------- */
  function barras(x){
    var D = {}, h = ''; (x.dias || []).forEach(function(d){ D[d.dia] = d; });
    for (var k = 29; k >= 0; k--) { var q = new Date(Date.now() - k * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), d = D[q], f = d ? d.fora / d.rondas : 0;
      h += '<i class="' + (!d ? '' : !f ? 'b' : f > .1 ? 'r' : 'm') + '" title="' + dia(q) + (d ? ': ' + (d.fora ? n(d.fora) + ' de ' + n(d.rondas) + ' testes sem resposta' : 'sem queda') : ': sem teste') + '"></i>'; }
    return '<div class="dias30">' + h + '</div>';
  }
  function copia(x){
    var s = x.saude || {};
    if (!x.rede_id) return '<span class="mut">não se aplica</span>';
    if (x.backup === 'ok') return '<span class="pill ok">Feita</span><div class="sync">' + dia(s.copia) + ', ' + n(s.copia_registros) + ' registros, arquivo conferido</div>';
    if (x.backup === 'falta') return '<span class="pill bad">Falhou</span><div class="sync">' + esc(x.backup_det) + '</div><button class="btn sm" onclick="vgRefazer(\'' + x.rede_id + '\',this)">Refazer agora</button>';
    if (x.backup === 'refazendo') return '<span class="pill warn">Refazendo</span><div class="sync">' + esc(x.backup_det) + '</div>';
    if (x.backup === 'aguardando') return '<span class="pill off">Primeira cópia esta noite</span>';
    return '<span class="mut">o banco ainda não informa</span>';
  }
  window.vgBloco = function(){
    var Q = []; V.alvos.forEach(function(x){ (x.quedas || []).forEach(function(q){ Q.push({ x: x, q: q }); }); }); Q.sort(function(a, b){ return new Date(b.q.inicio) - new Date(a.q.inicio); });
    return '<section class="painel"><h2>Sistemas no ar</h2><p class="mut">' + (V.ronda_em ? 'Último teste ' + ha(V.ronda_em) + '. ' : '') + 'A central abre o sistema e o banco de cada cliente a cada 10 minutos e só acusa queda depois de três tentativas.</p>' +
      (parada() ? '<div class="aviso">' + ic('ti-alert-triangle') + '<div>O vigia não roda ' + (V.ronda_em ? ha(V.ronda_em).replace('há', 'há cerca de') : 'ainda') + '. Clique em Verificar agora; se continuar assim, veja o programa prumo-vigia no Supabase da central.</div></div>' : '') +
      '<div class="tbl-wrap"><table><thead><tr><th>Sistema</th><th>Agora</th><th>Últimos 30 dias</th><th class="n">Resposta</th><th>Cópia de segurança</th></tr></thead><tbody>' + V.alvos.map(function(x){
        var p = x.rondas ? (100 - x.fora * 100 / x.rondas) : null;
        return '<tr><td><b>' + (x.slug ? '<a href="#cliente/' + esc(x.slug) + '">' + esc(x.nome) + '</a>' : esc(x.nome)) + '</b></td><td>' + pill(x) + (x.no_ar === false ? '<div class="sync">há ' + dura(x.desde) + ': ' + esc(x.detalhe) + '</div>' : '') + '<div style="margin-top:4px"><button class="lk" style="font-size:13px" onclick="vgLigar(\'' + esc(x.alvo) + '\',' + !x.ligada + ')">' + (x.ligada ? 'Desligar' : 'Ligar vigia') + '</button></div></td>' +
          '<td>' + barras(x) + '<div class="sync">' + (p == null ? 'sem teste ainda' : (p === 100 ? '100' : Math.min(99.99, p).toFixed(2).replace('.', ',')) + '% no ar') + '</div></td><td class="n">' + (x.ms && x.ligada ? n(x.ms) + ' ms' : '—') + '</td><td>' + copia(x) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (Q.length ? '<h3 style="font-size:16px;margin:18px 0 4px">Últimas quedas</h3>' + Q.slice(0, 6).map(function(y){ return '<div class="ev"><time>' + dt(y.q.inicio) + '</time><div><b>' + esc(y.x.nome) + '</b>, ' + esc({ tudo: 'sistema e banco', sistema: 'sistema', banco: 'banco' }[y.q.parte] || '') + '. ' + esc(y.q.motivo) + '. ' + (y.q.fim ? 'Durou ' + dura(y.q.inicio, y.q.fim) + '.' : '<b class="urg">Ainda fora.</b>') + '</div></div>'; }).join('') : '') + '</section>';
  };
  window.vgLigar = async function(a, l){ try { await rpc('prumo_vigia_ligar', { p_token: S.tk, p_alvo: a, p_ligar: l }); if (l) await rpc('prumo_vigia_agora', { p_token: S.tk }); await recarregar(); toast(l ? 'Vigia ligado. O primeiro teste sai em instantes.' : 'Vigia desligado para este sistema.'); } catch (e) { toast(msgErro(e)); } };
  window.vgRefazer = async function(id, b){ b.disabled = true;
    try { var r = S.d.redes.filter(function(x){ return x.id === id; })[0]; await redeRpc(r, 'prumo_saude', { p_refazer: 'copia' }); toast('Refazendo a cópia. Conferindo em 20 segundos.'); await new Promise(function(f){ setTimeout(f, 20000); }); await rpc('prumo_vigia_agora', { p_token: S.tk }); await new Promise(function(f){ setTimeout(f, 6000); }); await recarregar(); }
    catch (e) { toast(msgErro(e)); b.disabled = false; } };
  window.vgPend = function(add){
    if (parada()) add(0, 'ti-activity', 'O vigia dos clientes está parado', V.ronda_em ? 'Último teste ' + ha(V.ronda_em) + '.' : 'Ainda não rodou.', 'Ver', "ir('monitor')");
    if (!SG.dois) add(1, 'ti-lock', 'Ligue o segundo código no login', 'O Console alcança todos os clientes e hoje pede só e-mail e senha.', 'Ligar', 'fx2fa()');
    else if (SG.dois.reserva <= 2) add(2, 'ti-lock', 'Poucos códigos de reserva do login', 'Restam ' + SG.dois.reserva + '.', 'Gerar novos', "fx2faMudar('reserva')");
    if (!(SG.avisos || []).length) add(1, 'ti-bell', 'Receba os alertas no celular', 'Queda, backup, parcela atrasada e contato novo chegam na hora.', 'Ligar', 'fxAvisos()');
  };

  /* ---------- QR code: versao 5, correcao L, ate 106 letras. Feito aqui para o segredo nao sair da tela ---------- */
  function qr(t){
    var N = 37, D = 108, E = 26, i, j, k, ex = [], lg = [], bn = function(v, q){ return ('000000000' + v.toString(2)).slice(-q); };
    for (i = 0, k = 1; i < 255; i++) { ex[i] = k; lg[k] = i; k <<= 1; if (k > 255) k ^= 285; }
    var bits = '0100' + bn(t.length, 8), b = []; for (i = 0; i < t.length; i++) bits += bn(t.charCodeAt(i), 8);
    bits += '0000'; for (i = 0; i < bits.length; i += 8) b.push(parseInt(bits.substr(i, 8), 2)); for (k = 0; b.length < D; k ^= 1) b.push(k ? 17 : 236);
    var mul = function(x, y){ return x && y ? ex[(lg[x] + lg[y]) % 255] : 0; }, g = [1]; for (i = 0; i < E; i++) { var h = g.concat(0); for (j = 0; j < g.length; j++) h[j + 1] ^= mul(g[j], ex[i]); g = h; }
    var r = b.concat(new Array(E).fill(0)); for (i = 0; i < D; i++) { var c = r[i]; if (c) for (j = 0; j <= E; j++) r[i + j] ^= mul(g[j], c); }
    var W = b.concat(r.slice(D)), M = []; for (i = 0; i < N; i++) M.push(new Array(N).fill(null));
    [[0, 0], [0, N - 7], [N - 7, 0]].forEach(function(p){ for (i = -1; i < 8; i++) for (j = -1; j < 8; j++) { var y = p[0] + i, x = p[1] + j; if (y < 0 || x < 0 || y >= N || x >= N) continue; M[y][x] = i >= 0 && i < 7 && j >= 0 && j < 7 && (i % 6 === 0 || j % 6 === 0 || (i > 1 && i < 5 && j > 1 && j < 5)) ? 1 : 0; } });
    for (i = -2; i < 3; i++) for (j = -2; j < 3; j++) M[30 + i][30 + j] = Math.max(Math.abs(i), Math.abs(j)) === 1 ? 0 : 1;
    for (i = 8; i < N - 8; i++) M[6][i] = M[i][6] = i % 2 ? 0 : 1;
    var f = 8 << 10; for (i = 14; i >= 10; i--) if (f >> i & 1) f ^= 1335 << (i - 10); f = ((8 << 10) | f) ^ 21522; // nivel L, mascara 0
    for (i = 0; i < 15; i++) { var v = f >> i & 1; if (i < 6) M[i][8] = v; else if (i < 8) M[i + 1][8] = v; else M[N - 15 + i][8] = v; if (i < 8) M[8][N - 1 - i] = v; else if (i < 9) M[8][7] = v; else M[8][14 - i] = v; }
    M[N - 8][8] = 1; k = 0;
    for (var X = N - 1, up = true; X > 0; X -= 2, up = !up) { if (X === 6) X--; for (i = 0; i < N; i++) for (j = 0; j < 2; j++) { var Y = up ? N - 1 - i : i, z = X - j; if (M[Y][z] !== null) continue; M[Y][z] = ((k < W.length * 8 ? W[k >> 3] >> (7 - k % 8) & 1 : 0) ^ ((Y + z) % 2 ? 0 : 1)); k++; } }
    var p = ''; M.forEach(function(l, y){ l.forEach(function(q, x){ if (q) p += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'; }); });
    return '<svg class="qr" viewBox="0 0 45 45" role="img" aria-label="QR code" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h45v45H0z"/><path d="' + p + '"/></svg>';
  }
  window.vgQr = qr;

  /* ---------- avisos no celular ---------- */
  var iOS = /iPhone|iPad/.test(navigator.userAgent), app = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone, pode = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var fim = function(s){ return s.endpoint.slice(-24); }, aqui = function(){ var f = guarda('prumo_aviso'); return f && (SG.avisos || []).filter(function(x){ return x.fim === f; })[0]; };
  function u8(t){ t = (t + '===').slice(0, t.length + (4 - t.length % 4) % 4).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t), function(c){ return c.charCodeAt(0); }); }
  async function inscreve(s){ var j = s.toJSON(), r = await rpc('prumo_aviso_ligar', { p_token: S.tk, d: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, nome: nomeAparelho() } }); guarda('prumo_aviso', fim(s)); return r; }
  // ao abrir: se o navegador trocou o endereco, atualiza; se o aparelho foi removido em outro lugar, desliga aqui
  async function confere(){
    var f = guarda('prumo_aviso'); if (!pode || !f || Notification.permission !== 'granted') return;
    var g = await navigator.serviceWorker.getRegistration('./'), s = g && await g.pushManager.getSubscription();
    if (!s) return guarda('prumo_aviso', null);
    if (fim(s) !== f) { await inscreve(s); return recarregar(); }
    if (!aqui()) { await s.unsubscribe(); guarda('prumo_aviso', null); }
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function(e){ if (e.data && /^#[a-z]/.test(e.data.ir || '')) location.hash = e.data.ir; });
  window.fxAvisos = function(){
    var on = aqui(), h;
    if (on) h = '<div class="okmsg">Os avisos já chegam neste aparelho.</div>';
    else if (pode) h = '<p class="mut">Toque em Ligar e permita as notificações quando o navegador perguntar.</p><button class="btn pri" id="av-ok">' + ic('ti-bell') + ' Ligar neste aparelho</button>';
    else if (iOS && !app) h = '<div class="aviso info">' + ic('ti-info-circle') + '<div>No iPhone, os avisos só funcionam pelo ícone na Tela de Início. No Safari, toque em <b>Compartilhar</b>, depois em <b>Adicionar à Tela de Início</b>, abra o Console por esse ícone e volte aqui.</div></div>';
    else h = '<div class="aviso">' + ic('ti-alert-triangle') + '<div>Este navegador não recebe avisos. Use o Chrome no Android ou no computador, ou o Safari no iPhone.</div></div>';
    if (!iOS && !/Android/.test(navigator.userAgent)) h += '<hr class="risca"><h3 style="font-size:16px">No celular</h3><div class="qrl">' + qr('https://prumosistema.github.io/prumo/console/') + '<ol class="guia"><li>Aponte a câmera do celular para o código e abra o Console.</li><li>No iPhone: toque em <b>Compartilhar</b>, em <b>Adicionar à Tela de Início</b>, e abra pelo ícone novo.</li><li>Entre e, na tela Hoje, toque em <b>Ligar</b> no item de alertas.</li></ol></div>';
    modal('Avisos no celular', h + '<div id="av-msg"></div>');
    if ($('av-ok')) $('av-ok').onclick = async function(){
      var b = this, m = $('av-msg'); b.disabled = true; m.innerHTML = '';
      try {
        if (!SG.push) throw new Error('A central ainda está preparando a chave de envio. Tente de novo em 10 minutos.');
        if (await Notification.requestPermission() !== 'granted') throw new Error('As notificações estão bloqueadas para este site. Libere no cadeado, ao lado do endereço, e tente de novo.');
        var g = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
        var s = await g.pushManager.getSubscription(); if (s) await s.unsubscribe();
        s = await g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(SG.push) });
        var r = await inscreve(s); await rpc('prumo_aviso_testar', { p_token: S.tk, p_id: r.id }); await recarregar(); fecharModal(); toast('Ligado. Um aviso de teste chega em instantes.');
      } catch (e) { m.innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; b.disabled = false; }
    };
  };
  window.avTestar = async function(id){ try { await rpc('prumo_aviso_testar', { p_token: S.tk, p_id: id }); toast('Aviso de teste enviado.'); } catch (e) { toast(msgErro(e)); } };
  window.avTirar = async function(id){ try { var x = aqui(); await rpc('prumo_aviso_desligar', { p_token: S.tk, p_id: id }); if (x && x.id === id) { var g = await navigator.serviceWorker.getRegistration('./'), s = g && await g.pushManager.getSubscription(); if (s) await s.unsubscribe(); guarda('prumo_aviso', null); } await recarregar(); toast('Este aparelho não recebe mais avisos.'); } catch (e) { toast(msgErro(e)); } };

  /* ---------- segundo codigo ---------- */
  function mostraReserva(l){
    S.trava = true;
    modal('Guarde os códigos de reserva', '<p class="mut">Se você ficar sem o celular, cada um destes códigos entra uma vez no lugar do código do aplicativo. Eles não aparecem de novo.</p><pre class="sql" id="rs-t">' + esc(l.join('\n')) + '</pre><div class="barra-acoes"><button class="btn" id="rs-c">' + ic('ti-copy') + ' Copiar</button><button class="btn pri" id="rs-ok">Já guardei</button></div>');
    $('rs-c').onclick = function(){ copiar('Prumo Console, códigos de reserva:\n' + l.join('\n'), 'Códigos copiados.'); };
    $('rs-ok').onclick = async function(){ S.trava = false; fecharModal(); await recarregar(); };
  }
  window.fx2fa = function(){
    modal('Segundo código no login', '<p class="mut">Além da senha, o Console passa a pedir um código de 6 números que muda a cada 30 segundos no seu celular. Serve o Google Authenticator, o Microsoft Authenticator ou o app Senhas do iPhone.</p><form class="form" id="f-2a"><div class="campo full"><label for="d-s">Confirme a senha do Console</label><input id="d-s" type="password" autocomplete="current-password" required></div><div class="full barra-acoes"><button class="btn pri" type="submit">Continuar</button></div></form><div id="d-msg"></div>');
    $('f-2a').onsubmit = async function(ev){ ev.preventDefault();
      try { var r = await rpc('prumo_2fa_iniciar', { p_token: S.tk, p_senha: $('d-s').value }); passo2(r.segredo); } catch (e) { $('d-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; } };
  };
  function passo2(s){
    var u = 'otpauth://totp/Prumo%20Console?secret=' + s + '&issuer=Prumo';
    modal('Segundo código no login', '<div class="qrl">' + qr(u) + '<div><ol class="guia"><li>No aplicativo autenticador, toque em <b>+</b> e leia este código.</li><li>Digite abaixo os 6 números que aparecerem.</li></ol><p class="mut">Está no próprio celular? <a href="' + u + '">Abrir no aplicativo</a> ou digite a chave <code>' + s.replace(/(.{4})/g, '$1 ').trim() + '</code></p></div></div>' +
      '<form class="form" id="f-2b"><div class="campo full"><label for="d-c">Código de 6 números</label><input id="d-c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></div><div class="full barra-acoes"><button class="btn pri" type="submit">Ligar</button></div></form><div id="d-msg"></div>');
    $('d-c').focus();
    $('f-2b').onsubmit = async function(ev){ ev.preventDefault();
      try { var r = await rpc('prumo_2fa_ligar', { p_token: S.tk, p_codigo: $('d-c').value }); mostraReserva(r.reserva); } catch (e) { $('d-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; $('d-c').select(); } };
  }
  window.fx2faMudar = function(a){
    modal(a === 'reserva' ? 'Gerar códigos de reserva novos' : 'Desligar o segundo código', '<p class="mut">' + (a === 'reserva' ? 'Os códigos de reserva atuais deixam de valer.' : 'O Console volta a pedir só e-mail e senha, e os aparelhos de confiança são esquecidos.') + '</p><form class="form" id="f-2c"><div class="campo full"><label for="d-c">Código do aplicativo ou de reserva</label><input id="d-c" autocomplete="one-time-code" maxlength="12" required></div><div class="full barra-acoes"><button class="btn ' + (a === 'reserva' ? 'pri' : 'del') + '" type="submit">' + (a === 'reserva' ? 'Gerar' : 'Desligar') + '</button></div></form><div id="d-msg"></div>');
    $('f-2c').onsubmit = async function(ev){ ev.preventDefault();
      try { var r = await rpc('prumo_2fa_mudar', { p_token: S.tk, p_codigo: $('d-c').value, p_acao: a }); if (!r.ok) throw new Error('codigo nao confere'); if (r.reserva) return mostraReserva(r.reserva); fecharModal(); await recarregar(); toast('Segundo código desligado.'); }
      catch (e) { $('d-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; $('d-c').select(); } };
  };
  window.apEsquecer = async function(id){ try { await rpc('prumo_aparelho_esquecer', { p_token: S.tk, p_id: id }); await recarregar(); toast('Esse aparelho volta a pedir o código.'); } catch (e) { toast(msgErro(e)); } };

  window.vgAjustes = function(){
    var A = SG.avisos || [], P = SG.aparelhos || [], d = SG.dois, on = aqui(), l = function(t, s, b){ return '<tr><td><b>' + esc(t) + '</b><div class="sync">' + s + '</div></td><td class="bts">' + b + '</td></tr>'; };
    return '<section class="painel"><div class="cabp"><h2>Avisos no celular</h2><button class="btn sm' + (A.length ? '' : ' pri') + '" onclick="fxAvisos()">' + ic('ti-bell') + (on || A.length ? ' Ligar em outro aparelho' : ' Ligar') + '</button></div><p class="mut">Queda, backup, parcela atrasada e contato novo. Das 22h às 7h só toca se um cliente ativo ou o site sair do ar; o resto chega às 7h.</p>' +
      (A.length ? '<table><tbody>' + A.map(function(x){ return l(x.nome + (on && on.id === x.id ? ' (este aparelho)' : ''), x.ultimo ? 'Último aviso ' + ha(x.ultimo) : 'Ligado em ' + dia(x.em), '<button class="btn sm" onclick="avTestar(' + x.id + ')">Testar</button> <button class="btn sm del" onclick="avTirar(' + x.id + ')">Remover</button>'); }).join('') + '</tbody></table>' : '') + '</section>' +
      '<section class="painel"><div class="cabp"><h2>Segundo código no login</h2><div class="acoes">' + (d ? '<button class="btn sm" onclick="fx2faMudar(\'reserva\')">Novos códigos de reserva</button><button class="btn sm del" onclick="fx2faMudar(\'desligar\')">Desligar</button>' : '<button class="btn sm pri" onclick="fx2fa()">' + ic('ti-lock') + ' Ligar</button>') + '</div></div><p class="mut">' +
      (d ? 'Ligado em ' + dia(d.em) + '. ' + (d.reserva === 1 ? 'Resta 1 código' : 'Restam ' + d.reserva + ' códigos') + ' de reserva.' : 'Desligado. Com ele, a senha sozinha não abre o Console.') + '</p>' +
      (P.length ? '<h3 style="font-size:16px">Aparelhos de confiança</h3><table><tbody>' + P.map(function(x){ return l(x.nome, 'Usado ' + ha(x.uso) + '. Volta a pedir o código em ' + dia(x.expira), '<button class="btn sm" onclick="apEsquecer(' + x.id + ')">Esquecer</button>'); }).join('') + '</tbody></table>' : '') + '</section>';
  };
})();
