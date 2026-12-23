/* Prumo Console: monitoramento dos bancos dos clientes e alertas.
   Usa as funcoes da central prumo_monitor*, prumo_alerta_resolver. */
(function(){
  var MON = null, SUP = [], carregando = false;

  // botao no menu, logo depois de Redes
  var redes = document.querySelector('.nav[data-v="redes"]');
  var bt = document.createElement('button');
  bt.className = 'nav'; bt.dataset.v = 'monitor';
  bt.innerHTML = '<i class="ti ti-shield-check" aria-hidden="true"></i> Monitoramento <span id="mon-badge" class="pill bad" style="margin-left:auto;display:none"></span>';
  if (redes) redes.insertAdjacentElement('afterend', bt);
  bt.addEventListener('click', function(){
    S.v = 'monitor';
    document.querySelectorAll('.nav[data-v]').forEach(function(x){ x.classList.toggle('on', x === bt); });
    render();
  });
  document.querySelectorAll('.nav[data-v]').forEach(function(b){
    if (b !== bt) b.addEventListener('click', function(){ bt.classList.remove('on'); });
  });

  // render original + a nova vista
  var renderOriginal = window.render;
  window.render = function(){
    if (S.v === 'monitor') { $('vista').innerHTML = vMonitor(); carregarMonitor(); return; }
    renderOriginal();
  };

  var ST = {
    ok: ['ok', 'Tudo certo'],
    alterado: ['bad', 'Estrutura alterada'],
    erro_acesso: ['bad', 'Vínculo perdido'],
    sem_resposta: ['warn', 'Sem resposta'],
    sem_monitor: ['off', 'Monitor não instalado'],
    desligado: ['off', 'Não monitorada'],
    aguardando: ['teste', 'Aguardando primeira leitura']
  };
  function estado(r){
    if (!r.monitorar) return 'desligado';
    return r.status || 'aguardando';
  }
  function pill(s){ var m = ST[s] || ['off', s]; return '<span class="pill ' + m[0] + '">' + esc(m[1]) + '</span>'; }
  function lista(t, arr){
    if (!arr || !arr.length) return '';
    return '<div style="margin-top:10px"><b style="font-size:13px">' + esc(t) + '</b><ul style="margin:6px 0 0;padding-left:18px;font-size:13px">' +
      arr.slice(0, 15).map(function(x){ return '<li><code>' + esc(x) + '</code></li>'; }).join('') +
      (arr.length > 15 ? '<li>e mais ' + (arr.length - 15) + '</li>' : '') + '</ul></div>';
  }

  function quando(v){
    if (!v) return 'nunca';
    var dias = Math.floor((Date.now() - new Date(v).getTime()) / 864e5);
    return dias <= 0 ? 'hoje' : (dias === 1 ? 'ontem' : 'há ' + dias + ' dias');
  }
  function painel(r){
    var p = r.painel, lic = '';
    if (r.plano || r.valor_licenca || r.cuidado_ate) {
      lic = '<p style="font-size:14px;margin-top:8px">Licença: ' + esc(r.plano || '—') +
        (r.valor_licenca ? ' · R$ ' + Number(r.valor_licenca).toLocaleString('pt-BR') : '') +
        (r.cuidado_ate ? ' · cuidado até ' + new Date(r.cuidado_ate).toLocaleDateString('pt-BR') : '') + '</p>';
    }
    if (!p || !p.hoteis || !p.hoteis.length) return lic;
    var cad = {}; (r.hoteis || []).forEach(function(x){ cad[x.slug] = x; });
    function aptos(h){
      var c = cad[h.slug] || {}, a = Number(c.aptos) || 0, k = Number(c.aptos_contratados) || 0;
      if (!k) return a ? n(a) + ' <span style="color:var(--mut)">/ sem contrato</span>' : '—';
      return a > k ? '<b style="color:var(--urg)">' + n(a) + ' / ' + n(k) + '</b>' : n(a) + ' / ' + n(k);
    }
    function apar(h){
      if (h.aparelhos == null) return '<span style="color:var(--mut)">—</span>';
      if (!h.aparelhos) return '<span class="pill warn">0</span>';
      return n(h.aparelhos) + (h.aparelhos_app ? ' <span style="color:var(--mut)">(' + n(h.aparelhos_app) + ' no app)</span>' : '');
    }
    return lic + '<div class="tbl-wrap" style="margin-top:10px"><table><thead><tr><th>Hotel</th><th>Último acesso</th><th class="n">Pessoas 7 dias</th><th class="n">Usuários</th><th class="n">Aptos / contrato</th><th class="n">Alerta ligado</th><th class="n">Abertos</th><th class="n">Atrasados</th><th class="n">Urgentes</th><th class="n">Concluídos 30 d</th><th class="n">Tempo médio</th></tr></thead><tbody>' +
      p.hoteis.map(function(h){
        var parado = !h.ultimo_acesso || (Date.now() - new Date(h.ultimo_acesso).getTime()) > 7 * 864e5;
        return '<tr><td>' + esc(h.nome) + '</td><td>' + (parado ? '<span class="pill warn">' + quando(h.ultimo_acesso) + '</span>' : quando(h.ultimo_acesso)) + '</td>' +
          '<td class="n">' + n(h.pessoas_7d) + '</td><td class="n">' + n(h.usuarios) + '</td><td class="n">' + aptos(h) + '</td><td class="n">' + apar(h) + '</td><td class="n">' + n(h.abertos) + '</td>' +
          '<td class="n">' + (h.atrasados ? '<b style="color:var(--urg)">' + n(h.atrasados) + '</b>' : '0') + '</td>' +
          '<td class="n">' + n(h.urgentes) + '</td><td class="n">' + n(h.concluidos_30d) + '</td><td class="n">' + horas(h.tempo_medio_h) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p style="font-size:13px;color:var(--mut);margin-top:6px">Prumo Controle: último acesso ' + quando(p.controle_ultimo_acesso) + (p.controle_aparelhos != null ? ', ' + n(p.controle_aparelhos) + ' aparelho(s) com alerta' : '') +
      '. Atrasado: aberto há mais de 3 dias ou com data prevista vencida. Alerta ligado: celulares e computadores inscritos para receber o alerta' +
      (p.hoteis[0] && p.hoteis[0].aparelhos == null ? ' (o banco desta rede ainda não informa; entra na próxima atualização do monitor dela)' : '') + '.</p>';
  }

  function badge(){
    var b = $('mon-badge'); if (!b || !MON) return;
    var n = (MON.alertas || []).length;
    b.textContent = n; b.style.display = n ? 'inline-flex' : 'none';
  }

  async function carregarMonitor(silencioso){
    if (carregando || !S.tk) return; carregando = true;
    try {
      var res = await Promise.all([rpc('prumo_monitor', { p_token: S.tk }), rpc('prumo_suporte_lista', { p_token: S.tk }).catch(function(){ return []; })]);
      MON = res[0]; SUP = res[1] || [];
    }
    catch (e) { if (!silencioso) toast(msgErro(e)); }
    carregando = false; badge();
    if (S.v === 'monitor') $('vista').innerHTML = vMonitor();
  }
  window.carregarMonitor = carregarMonitor;

  function vMonitor(){
    var topo = '<div class="topo"><div><h1>Monitoramento</h1><p>A central lê a estrutura do banco de cada rede a cada 6 horas e avisa se alguém alterou o sistema ou desfez o vínculo.</p></div>' +
      '<button class="btn pri" onclick="monAgora(this)"><i class="ti ti-refresh" aria-hidden="true"></i> Verificar agora</button></div>';
    if (!MON) return topo + '<section class="painel"><div class="vazio">Carregando...</div></section>';
    var A = MON.alertas || [], R = MON.redes || [];
    var alertas = '<section class="painel"><h2>Alertas abertos</h2>' + (A.length ? A.map(function(a){
        var cls = a.nivel === 'alto' ? 'bad' : (a.nivel === 'medio' ? 'warn' : 'off');
        return '<div class="aviso" style="display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin-top:10px">' +
          '<div><span class="pill ' + cls + '">' + esc(a.nivel) + '</span> <b>' + esc(a.titulo) + '</b><div style="font-size:13px;color:var(--mut);margin-top:4px">Desde ' + dt(a.em) + '</div></div>' +
          '<button class="btn sm" onclick="monResolver(' + a.id + ')"><i class="ti ti-check" aria-hidden="true"></i> Marcar resolvido</button></div>';
      }).join('') : '<div class="vazio">Nenhum alerta aberto.</div>') + '</section>';

    var cards = R.map(function(r, i){
      var s = estado(r), c = r.contagem || {}, d = r.diferencas || {};
      var ddl = (r.ddl_recentes || []).slice(0, 5).map(function(x){ return dt(x.em) + ' · ' + x.comando + ' ' + (x.objeto || '') + ' · ' + (x.papel || ''); });
      return '<article class="painel" style="margin-top:14px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">' +
        '<h2 style="margin:0">' + esc(r.nome) + '</h2>' + pill(s) + '</div>' +
        (r.monitorar ? '<p style="font-size:14px;color:var(--mut);margin-top:8px">Última leitura: ' + dt(r.coletado_em) + ' · Último contato bom: ' + dt(r.ultimo_ok) +
          (r.banco_mb != null ? ' · Banco: ' + String(r.banco_mb).replace('.', ',') + ' MB de 500 MB' : '') +
          (c.tabelas ? ' · ' + c.tabelas + ' tabelas, ' + c.funcoes + ' funções' : '') +
          (r.gatilho_ativo === false ? ' · <b style="color:var(--urg)">registro de mudanças desligado</b>' : '') + '</p>' +
          (r.detalhe ? '<p style="font-size:13px;color:var(--mut)">Resposta: ' + esc(r.detalhe) + '</p>' : '') +
          painel(r) +
          (s === 'alterado' ? lista('Novos', d.novos) + lista('Removidos', d.removidos) + lista('Alterados', d.alterados) : '') +
          (ddl.length ? lista('Últimas mudanças registradas no banco', ddl) : '')
        : '<p style="font-size:14px;color:var(--mut);margin-top:8px">Esta rede não está sendo monitorada. Antes de ligar, instale o monitoramento no banco dela.</p>') +
        '<div class="acoes" style="margin-top:12px">' +
        (r.ligado ? '<button class="btn sm esc" onclick="monSuporte(' + i + ')"><i class="ti ti-lifebuoy" aria-hidden="true"></i> Entrar como suporte</button>' : '') +
        (r.monitorar
          ? (s === 'alterado' ? '<button class="btn sm" onclick="monAceitar(' + i + ')"><i class="ti ti-check" aria-hidden="true"></i> Aceitar estrutura atual</button>' : '') +
            '<button class="btn sm" onclick="monLigar(' + i + ',false)"><i class="ti ti-player-pause" aria-hidden="true"></i> Parar de monitorar</button>'
          : '<button class="btn sm esc" onclick="monLigar(' + i + ',true)"><i class="ti ti-player-play" aria-hidden="true"></i> Monitorar</button>') +
        '</div></article>';
    }).join('');
    var hist = cfBloco() + '<section class="painel" style="margin-top:14px"><h2>Acessos de suporte</h2>' +
      (SUP && SUP.length ? '<div class="tbl-wrap"><table><thead><tr><th>Quando</th><th>Rede</th><th>Onde</th><th class="n">Horas</th><th>Motivo</th></tr></thead><tbody>' +
        SUP.map(function(s){ return '<tr><td>' + dt(s.em) + '</td><td>' + esc(s.rede) + '</td><td>' + esc(s.tipo === 'portal' ? 'Prumo Controle' : s.hotel) + '</td><td class="n">' + esc(s.horas) + '</td><td>' + esc(s.motivo) + (s.http && s.http !== 200 ? ' <span class="pill bad">falhou</span>' : '') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' : '<div class="vazio">Nenhum acesso de suporte ainda.</div>') +
      '<p style="font-size:13px;color:var(--mut);margin-top:10px">Cada entrada fica registrada aqui e também no banco do hotel.</p></section>';
    return topo + alertas + cards + hist;
  }

  function cfBloco(){
    var cf = MON.cloudflare || {}, lim = cf.limite || 100000, D = cf.dias || [];
    var h = '<section class="painel" style="margin-top:14px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">Cloudflare · pedidos por dia</h2>' +
      (cf.configurado ? '<button class="btn sm" onclick="monCf(this)"><i class="ti ti-refresh" aria-hidden="true"></i> Atualizar</button>' : '') + '</div>';
    if (!cf.configurado) {
      return h + '<p style="font-size:14px;margin-top:10px">O plano grátis atende até 100.000 pedidos por dia, somando todos os endereços athosadm.com.br/prumo. Para a central acompanhar, falta um token de leitura do Cloudflare:</p>' +
        '<ol style="font-size:14px;margin:6px 0 0;padding-left:18px"><li>No Cloudflare da Prumo, em <b>Manage Account › Account API Tokens</b>, crie um token com a permissão <b>Account Analytics: Read</b>.</li>' +
        '<li>No Supabase da central, em <b>Project Settings › Vault</b>, guarde o token com o nome <code>prumo_cloudflare_token</code>.</li>' +
        '<li>A leitura passa a rodar sozinha a cada hora e avisa aqui quando passar de 80% do limite.</li></ol></section>';
    }
    var hoje = D[0] && D[0].dia === new Date().toISOString().slice(0, 10) ? Number(D[0].pedidos) : 0, pct = Math.min(100, Math.round(hoje / lim * 100));
    h += '<p style="font-size:14px;margin-top:10px"><b>Hoje:</b> ' + n(hoje) + ' de ' + n(lim) + ' (' + pct + '%)' + (cf.atualizado_em ? ' · lido ' + dt(cf.atualizado_em) : '') + '</p>' +
      '<div style="height:10px;border-radius:6px;background:var(--s3);overflow:hidden;margin-top:6px"><div style="height:100%;width:' + pct + '%;background:' + (pct >= 80 ? 'var(--urg)' : 'var(--ok,#2F8F6B)') + '"></div></div>';
    if (D.length) h += '<div class="tbl-wrap" style="margin-top:10px"><table><thead><tr><th>Dia (UTC)</th><th class="n">Pedidos</th><th class="n">% do limite</th></tr></thead><tbody>' +
      D.map(function(d){ return '<tr><td>' + esc(String(d.dia).split('-').reverse().join('/')) + '</td><td class="n">' + n(d.pedidos) + '</td><td class="n">' + Math.round(Number(d.pedidos) / lim * 100) + '%</td></tr>'; }).join('') + '</tbody></table></div>';
    else h += '<p style="font-size:13px;color:var(--mut);margin-top:8px">Ainda sem leitura. Clique em Atualizar.</p>';
    if (cf.ultimo_erro) h += '<p style="font-size:13px;color:var(--urg);margin-top:8px">Última leitura falhou: ' + esc(cf.ultimo_erro) + '</p>';
    return h + '<p style="font-size:13px;color:var(--mut);margin-top:8px">O Cloudflare zera a contagem à meia-noite UTC (21h em Brasília).</p></section>';
  }
  window.monCf = async function(b){
    if (b) b.disabled = true;
    try {
      var r = await rpc('prumo_cf_agora', { p_token: S.tk });
      if (!r || !r.ok) throw new Error('Token do Cloudflare não configurado.');
      await new Promise(function(res){ setTimeout(res, 5000); });
      await rpc('prumo_cf_coletar', { p_token: S.tk });
      await carregarMonitor();
    } catch (e) { toast(msgErro(e)); }
    if (b) b.disabled = false;
  };

  window.monAgora = async function(b){
    if (b) b.disabled = true;
    try {
      await rpc('prumo_monitor_agora', { p_token: S.tk });
      toast('Verificando os bancos. O resultado aparece em alguns segundos.');
      await new Promise(function(r){ setTimeout(r, 7000); });
      await rpc('prumo_monitor_coletar', { p_token: S.tk });
      await carregarMonitor();
    } catch (e) { toast(msgErro(e)); }
    if (b) b.disabled = false;
  };
  window.monResolver = function(id){
    modal('Marcar alerta como resolvido', '<div class="campo full"><label for="mon-obs">O que foi feito</label><input id="mon-obs" type="text" placeholder="Ex.: conversei com o hotel e desfizemos a mudança"></div>' +
      '<div style="margin-top:16px"><button class="btn pri" id="mon-ok">Marcar resolvido</button></div>');
    $('mon-ok').onclick = async function(){
      try { await rpc('prumo_alerta_resolver', { p_token: S.tk, p_id: id, p_obs: $('mon-obs').value }); fecharModal(); await carregarMonitor(); }
      catch (e) { toast(msgErro(e)); }
    };
  };
  window.monAceitar = function(i){
    var r = MON.redes[i];
    modal('Aceitar estrutura atual', '<div class="aviso"><i class="ti ti-alert-triangle" aria-hidden="true"></i><div>A estrutura atual do banco de <b>' + esc(r.nome) +
      '</b> passa a ser a oficial. Use só depois de uma atualização feita pela Prumo, ou depois de conferir que a mudança está certa.</div></div>' +
      '<div class="campo full" style="margin-top:12px"><label for="mon-obs">Motivo</label><input id="mon-obs" type="text" placeholder="Ex.: atualização da versão 2027-01"></div>' +
      '<div style="margin-top:16px"><button class="btn pri" id="mon-ok">Aceitar</button></div>');
    $('mon-ok').onclick = async function(){
      try { await rpc('prumo_monitor_aceitar', { p_token: S.tk, p_rede: r.rede_id, p_obs: $('mon-obs').value }); fecharModal(); await carregarMonitor(); }
      catch (e) { toast(msgErro(e)); }
    };
  };
  window.monLigar = async function(i, ligar){
    var r = MON.redes[i];
    try {
      await rpc('prumo_monitor_ligar', { p_token: S.tk, p_rede: r.rede_id, p_ligar: ligar });
      toast(ligar ? 'Monitoramento ligado. Rode "Verificar agora" para a primeira leitura.' : 'Monitoramento parado.');
      await carregarMonitor();
    } catch (e) { toast(msgErro(e)); }
  };

  window.monSuporte = function(i){
    var r = MON.redes[i];
    var op = '<option value="portal">Prumo Controle (Dashboard da rede)</option>' +
      (r.hoteis || []).map(function(h){ return '<option value="h:' + esc(h.slug) + '">' + esc(h.nome) + '</option>'; }).join('');
    modal('Entrar como suporte', '<div class="aviso info"><i class="ti ti-info-circle" aria-hidden="true"></i><div>Você entra como <b>Suporte Prumo</b>, com perfil de administrador. O acesso vale pelas horas escolhidas e fica registrado aqui e no banco de <b>' + esc(r.nome) + '</b>.</div></div>' +
      '<div class="campo full" style="margin-top:12px"><label for="sup-onde">Onde entrar</label><select id="sup-onde">' + op + '</select></div>' +
      '<div class="campo full" style="margin-top:12px"><label for="sup-h">Validade</label><select id="sup-h"><option value="1">1 hora</option><option value="2" selected>2 horas</option><option value="4">4 horas</option><option value="8">8 horas</option></select></div>' +
      '<div class="campo full" style="margin-top:12px"><label for="sup-m">Motivo</label><input id="sup-m" type="text" placeholder="Ex.: hotel pediu ajuda para cadastrar áreas"></div>' +
      '<div id="sup-msg" style="margin-top:10px;font-size:14px"></div>' +
      '<div style="margin-top:16px"><button class="btn pri" id="sup-ok"><i class="ti ti-login" aria-hidden="true"></i> Entrar</button></div>');
    $('sup-ok').onclick = async function(){
      var onde = $('sup-onde').value, motivo = $('sup-m').value.trim(), msg = $('sup-msg');
      if (!motivo) { msg.textContent = 'Escreva o motivo do acesso.'; return; }
      var tipo = onde === 'portal' ? 'portal' : 'hotel', hotel = tipo === 'hotel' ? onde.slice(2) : null;
      var janela = window.open('about:blank', '_blank');
      this.disabled = true; msg.textContent = 'Criando o acesso no banco da rede...';
      try {
        var a = await rpc('prumo_suporte_entrar', { p_token: S.tk, p_rede: r.rede_id, p_tipo: tipo, p_hotel: hotel, p_horas: Number($('sup-h').value), p_motivo: motivo });
        var st = null;
        for (var k = 0; k < 12; k++) {
          await new Promise(function(res){ setTimeout(res, 1000); });
          st = await rpc('prumo_suporte_status', { p_token: S.tk, p_id: a.id });
          if (st && st.pronto) break;
        }
        if (!st || !st.pronto) throw new Error('O banco da rede não respondeu a tempo. Tente de novo.');
        if (!st.ok) throw new Error('O banco da rede recusou o acesso (' + (st.http || '?') + '). Confira o monitoramento.');
        var base = String(a.sistema_url || '').replace(/(index\.html|dashboard\.html)?$/, '');
        // Sistema servido pelo endereco unico da Prumo (/sistema/): precisa do codigo da rede
        var cod = /\/sistema\/$/.test(base) ? await rpc('prumo_rede_codigo', { p_token: S.tk, p_rede: r.rede_id }).catch(function(){ return null; }) : null;
        var qc = cod ? 'c=' + encodeURIComponent(cod) : '';
        var url = tipo === 'portal' ? base + 'index.html' + (qc ? '?' + qc : '') + '#dashboard&suporte=' + a.token : base + 'index.html?hotel=' + encodeURIComponent(hotel) + (qc ? '&' + qc : '') + '#suporte=' + a.token;
        if (janela) janela.location.href = url; else location.href = url;
        fecharModal(); carregarMonitor(true);
      } catch (e) {
        if (janela) janela.close();
        msg.textContent = msgErro(e); this.disabled = false;
      }
    };
  };

  // atualiza o contador de alertas depois do login e a cada 10 minutos
  setInterval(function(){ if (S.tk) carregarMonitor(true); }, 600000);
  var tentativas = 0, espera = setInterval(function(){
    tentativas++;
    if (S.tk && !$('app').classList.contains('hide')) { clearInterval(espera); carregarMonitor(true); }
    if (tentativas > 600) clearInterval(espera);
  }, 1000);
})();
