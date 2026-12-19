/* Prumo Console: monitoramento dos bancos dos clientes e alertas.
   Usa as funcoes da central prumo_monitor*, prumo_alerta_resolver. */
(function(){
  var MON = null, carregando = false;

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

  function badge(){
    var b = $('mon-badge'); if (!b || !MON) return;
    var n = (MON.alertas || []).length;
    b.textContent = n; b.style.display = n ? 'inline-flex' : 'none';
  }

  async function carregarMonitor(silencioso){
    if (carregando || !S.tk) return; carregando = true;
    try { MON = await rpc('prumo_monitor', { p_token: S.tk }); }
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
          (s === 'alterado' ? lista('Novos', d.novos) + lista('Removidos', d.removidos) + lista('Alterados', d.alterados) : '') +
          (ddl.length ? lista('Últimas mudanças registradas no banco', ddl) : '')
        : '<p style="font-size:14px;color:var(--mut);margin-top:8px">Esta rede não está sendo monitorada. Antes de ligar, instale o monitoramento no banco dela.</p>') +
        '<div class="acoes" style="margin-top:12px">' +
        (r.monitorar
          ? (s === 'alterado' ? '<button class="btn sm" onclick="monAceitar(' + i + ')"><i class="ti ti-check" aria-hidden="true"></i> Aceitar estrutura atual</button>' : '') +
            '<button class="btn sm" onclick="monLigar(' + i + ',false)"><i class="ti ti-player-pause" aria-hidden="true"></i> Parar de monitorar</button>'
          : '<button class="btn sm esc" onclick="monLigar(' + i + ',true)"><i class="ti ti-player-play" aria-hidden="true"></i> Monitorar</button>') +
        '</div></article>';
    }).join('');
    return topo + alertas + cards;
  }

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

  // atualiza o contador de alertas depois do login e a cada 10 minutos
  setInterval(function(){ if (S.tk) carregarMonitor(true); }, 600000);
  var tentativas = 0, espera = setInterval(function(){
    tentativas++;
    if (S.tk && !$('app').classList.contains('hide')) { clearInterval(espera); carregarMonitor(true); }
    if (tentativas > 600) clearInterval(espera);
  }, 1000);
})();
