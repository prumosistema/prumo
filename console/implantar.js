/* Prumo Console: implantacao de uma rede nova, passo a passo.
   Usa a central: prumo_instalador_*, prumo_rede_publicar, prumo_rede_codigos, prumo_monitor*. */
(function(){
  var IMP = { info: null, codigos: {}, monitor: {}, protegidas: {}, extra: {}, contr: {}, carregando: false };
  var SITE = 'https://athosadm.com.br/prumo/';

  // botao no menu, logo depois de Redes
  var redes = document.querySelector('.nav[data-v="redes"]');
  var bt = document.createElement('button');
  bt.className = 'nav'; bt.dataset.v = 'implantar';
  bt.innerHTML = '<i class="ti ti-rocket" aria-hidden="true"></i> Implantação';
  if (redes) redes.insertAdjacentElement('afterend', bt);
  bt.addEventListener('click', function(){
    S.v = 'implantar';
    document.querySelectorAll('.nav[data-v]').forEach(function(x){ x.classList.toggle('on', x === bt); });
    render();
  });
  document.querySelectorAll('.nav[data-v]').forEach(function(b){
    if (b !== bt) b.addEventListener('click', function(){ bt.classList.remove('on'); });
  });

  var renderAntes = window.render;
  window.render = function(){
    if (S.v === 'implantar') { $('vista').innerHTML = vImplantar(); carregarImp(); return; }
    renderAntes();
  };

  async function carregarImp(){
    if (IMP.carregando || !S.tk) return; IMP.carregando = true;
    try {
      var R = S.d.redes || [];
      var res = await Promise.all([
        rpc('prumo_instalador_info', { p_token: S.tk }),
        rpc('prumo_monitor', { p_token: S.tk }).catch(function(){ return null; }),
        rpc('prumo_rede_protegida', { p_token: S.tk }).catch(function(){ return {}; }),
        rpc('prumo_redes_extra', { p_token: S.tk }).catch(function(){ return {}; }),
        rpc('prumo_contratos', { p_token: S.tk }).catch(function(){ return {}; }),
        rpc('prumo_programas_info', { p_token: S.tk }).catch(function(){ return null; })
      ].concat(R.map(function(r){ return rpc('prumo_rede_codigos', { p_token: S.tk, p_rede: r.id }).catch(function(){ return null; }); })));
      IMP.info = res[0];
      IMP.monitor = {};
      ((res[1] && res[1].redes) || []).forEach(function(m){ IMP.monitor[m.rede_id] = m; });
      IMP.protegidas = res[2] || {};
      IMP.extra = res[3] || {};
      IMP.contr = res[4] || {};
      R.forEach(function(r, i){ IMP.codigos[r.id] = res[6 + i]; });
      IMP.prog = res[5];
    } catch (e) { toast(msgErro(e)); }
    IMP.carregando = false;
    if (S.v === 'implantar') $('vista').innerHTML = vImplantar();
  }

  function aptosTxt(r, h){
    var c = IMP.contr[r.id + '/' + h.slug], a = Number(h.aptos) || 0;
    if (!c) return esc(h.nome) + ' <span style="color:var(--mut)">(' + a + ' aptos, sem contrato)</span>';
    var acima = a > c;
    return esc(h.nome) + ' <span style="' + (acima ? 'color:var(--urg);font-weight:700' : 'color:var(--mut)') + '">(' + a + ' de ' + c + ' aptos' + (acima ? ', acima do contratado' : '') + ')</span>';
  }
  window.impAptosTxt = aptosTxt;
  /* programas do banco do cliente (r2-arquivos e r2-backup): situacao em cada rede */
  function progTxt(r){
    if (!IMP.prog) return '';
    var x = (IMP.prog.redes || {})[r.id];
    if (!x) return '<br>Programas de arquivos e backup: <b>falta publicar por aqui</b>.';
    return '<br>Programas de arquivos e backup: ' + (x.atual ? 'atualizados em ' + dt(x.em) + '.' : '<b>há versão nova para publicar</b>.');
  }
  function telaToken(){
    return '<div class="aviso"><i class="ti ti-key" aria-hidden="true"></i><div>Falta o token da API do Supabase no cofre da central. Isso é feito uma vez só.</div></div>' +
      '<ol style="margin:12px 0 0;padding-left:20px;font-size:14px;line-height:1.7">' +
      '<li>Entre no Supabase com a conta prumo@athosadm.com.br e abra <a href="https://supabase.com/dashboard/account/tokens" target="_blank" rel="noopener">Access Tokens</a>.</li>' +
      '<li>Gere um token com nome "Prumo central" e validade de 1 ano, com acesso completo à conta (o Supabase chama de <b>Legacy</b>), para valer também nos projetos dos próximos clientes. Copie o valor.</li>' +
      '<li>Abra o <a href="https://supabase.com/dashboard/project/aeviragcoynacgclgzzi/integrations/vault/secrets" target="_blank" rel="noopener">cofre (Vault) da central</a> e adicione um segredo com o nome <b>prumo_supabase_token</b> e o token como valor.</li>' +
      '<li>Volte aqui e tente de novo.</li></ol>';
  }
  function progErro(e){ return /falta o token/i.test(String(e && e.message || e)) ? telaToken() : '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  async function progPedir(tipo, rede){
    var a = await rpc('prumo_programas_pedir', { p_token: S.tk, p_tipo: tipo, p_rede: rede || null });
    for (var k = 0; k < 100; k++) {
      await new Promise(function(f){ setTimeout(f, 2500); });
      var v = await rpc('prumo_programas_ver', { p_token: S.tk, p_pedido: a.pedido });
      if (v.status === 'ok') return v;
      if (v.status === 'erro') throw new Error(v.detalhe || 'Não foi possível concluir.');
    }
    throw new Error('O publicador demorou demais. Atualize a tela e confira.');
  }
  window.impProgramas = async function(i, b){
    var r = S.d.redes[i];
    if (!confirmar('Publicar os programas de arquivos e backup no Supabase de ' + r.nome + '?')) return;
    b.disabled = true; toast('Publicando os programas (leva até 1 minuto)...');
    try { var v = await progPedir('publicar', r.id); toast(v.detalhe); await carregarImp(); }
    catch (e) { modal('Publicar programas · ' + r.nome, progErro(e)); }
    b.disabled = false;
  };
  function refDoUrl(u){ var m = /^https:\/\/([a-z0-9]{20})\.supabase\.co/.exec(u || ''); return m ? m[1] : ''; }
  function sistemaProprio(r){ return r.sistema_url && r.sistema_url.indexOf('prumo-app.prumo-4cc.workers.dev') < 0 && !(IMP.codigos[r.id] && IMP.codigos[r.id].publicada); }

  function passo(ok, titulo, texto, acoes, atual){
    var cor = ok ? 'var(--sinal-t)' : (atual ? 'var(--noite)' : 'var(--mut)');
    var ic = ok ? 'ti-circle-check' : (atual ? 'ti-circle-arrow-right' : 'ti-circle-dashed');
    return '<li style="display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--s3)">' +
      '<i class="ti ' + ic + '" aria-hidden="true" style="font-size:22px;color:' + cor + ';margin-top:1px"></i>' +
      '<div style="flex:1;min-width:0"><b style="font-size:15px">' + esc(titulo) + '</b>' +
      '<div style="font-size:14px;color:var(--mut);margin-top:2px">' + texto + '</div>' +
      (acoes ? '<div class="acoes" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">' + acoes + '</div>' : '') + '</div></li>';
  }

  function vImplantar(){
    var R = S.d.redes || [], inf = IMP.info;
    var topo = '<div class="topo"><div><h1>Implantação</h1><p>Do contrato assinado ao hotel usando o sistema: cada rede com os passos na ordem.</p></div>' +
      '<button class="btn pri" onclick="redeForm()"><i class="ti ti-plus" aria-hidden="true"></i> Novo cliente</button></div>';
    var instal = '<section class="painel"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">' +
      '<div><h2 style="margin:0">Instalador do banco</h2><p style="font-size:14px;color:var(--mut);margin:6px 0 0">' +
      (inf && inf.versao ? 'Versão ' + inf.versao + ' de ' + dt(inf.criado_em) + ' · ' + Math.round((inf.bytes || 0) / 1024) + ' KB · gerado a partir de ' + esc(inf.origem || '') :
        (inf ? 'Nenhuma versão ainda.' : 'Carregando...')) +
      '</p><p style="font-size:13px;color:var(--mut);margin:4px 0 0">Monta um banco novo igual ao do sistema atual, sem dados. Cada rede recebe chaves próprias e já sai pareada com a central.</p>' +
      (IMP.prog ? '<p style="font-size:13px;color:var(--mut);margin:4px 0 0">Programas (arquivos e backup): ' +
        ((IMP.prog.programas || []).length ? IMP.prog.programas.map(function(x){ return esc(x.slug) + ' versão ' + x.versao; }).join(' · ') : 'ainda não lidos. Clique em Gerar versão nova.') + '</p>' : '') + '</div>' +
      '<button class="btn" onclick="impAtualizarInstalador(this)"><i class="ti ti-refresh" aria-hidden="true"></i> Gerar versão nova</button></div></section>';

    var cards = R.map(function(r, i){
      var c = IMP.codigos[r.id] || {}, m = IMP.monitor[r.id] || {};
      if (sistemaProprio(r)) {
        return '<article class="painel" style="margin-top:14px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">' + esc(r.nome) + '</h2>' + pillStatus(r.status) + '</div>' +
          '<p style="font-size:14px;color:var(--mut);margin:8px 0 0">Rede com sistema próprio, publicado fora da Prumo. A migração para o endereço único é feita à parte, com cuidado.</p></article>';
      }
      if (r.status === 'encerrada') {
        return '<article class="painel" style="margin-top:14px;opacity:.85"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><h2 style="margin:0">' + esc(r.nome) + '</h2>' + pillStatus(r.status) + '</div>' +
          '<p style="font-size:14px;color:var(--mut);margin:8px 0 0">Cliente encerrado. Os códigos não abrem mais o sistema, o monitoramento está desligado e a central não guarda mais o acesso ao banco dele. Os dados continuam no Supabase do cliente.</p>' +
          '<div style="border-top:1px solid var(--s3);padding-top:12px;margin-top:12px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">' +
          '<button class="btn sm" onclick="impDesinstalar(' + i + ')"><i class="ti ti-database-off" aria-hidden="true"></i> Desinstalador</button>' +
          '<button class="btn sm del" onclick="impExcluir(' + i + ')"><i class="ti ti-trash" aria-hidden="true"></i> Excluir rede</button></div></article>';
      }
      var temBanco = !!r.supabase_url;
      var instalado = !!r.conectada;
      var hs = (r.hoteis || []).filter(function(h){ return h.ativo && !h.lixeira; });
      var publicada = !!c.publicada;
      var monitor = !!m.monitorar;
      var ref = refDoUrl(r.supabase_url);
      var ex = IMP.extra[r.id] || {}, ehHotel = ex.produto === 'hotel';
      var caminho = SITE + r.slug + '/';
      var plano = (ex.hoteis_plano || []).filter(function(p){ return !(r.hoteis || []).some(function(h){ return h.slug === p.slug; }); });
      var atual = !temBanco ? 2 : (!instalado ? 3 : (!hs.length ? 4 : (!publicada ? 5 : (!monitor ? 6 : 7))));
      var passos =
        passo(true, '1. Cadastro e licença', esc((r.plano || 'licença') + (r.valor_licenca ? ' · R$ ' + Number(r.valor_licenca).toLocaleString('pt-BR') : '') + (r.limite_hoteis ? ' · até ' + r.limite_hoteis + ' hotéis' : '')),
          '<button class="btn sm" onclick="redeForm(' + i + ')"><i class="ti ti-pencil" aria-hidden="true"></i> Editar</button>') +
        passo(temBanco, '2. Banco do cliente no Supabase',
          temBanco ? 'Projeto ' + esc(ref || r.supabase_url) + '. O banco é do cliente; a Prumo entra como membro convidado.' :
            'O cliente cria a conta e o projeto no Supabase (região São Paulo) e convida prumo@athosadm.com.br. Depois use Instalar automaticamente: liga o banco e instala o sistema de uma vez.',
          (!instalado ? '<button class="btn sm' + (atual === 2 ? ' esc' : '') + '" onclick="impAuto(' + i + ')"><i class="ti ti-wand" aria-hidden="true"></i> Instalar automaticamente</button>' : '') +
          '<button class="btn sm" onclick="redeForm(' + i + ')"><i class="ti ti-database" aria-hidden="true"></i> ' + (temBanco ? 'Ver dados do banco' : 'Preencher à mão') + '</button>', atual === 2) +
        passo(instalado, '3. Instalar o sistema no banco',
          instalado ? 'Instalado e respondendo à central.' + progTxt(r) : 'Copie o instalador e rode uma vez no SQL Editor do projeto do cliente. Depois clique em Verificar.',
          temBanco ? '<button class="btn sm' + (atual === 3 ? ' esc' : '') + '" onclick="impInstalador(' + i + ')"><i class="ti ti-download" aria-hidden="true"></i> Instalador</button>' +
            '<button class="btn sm" onclick="impVerificar(' + i + ',this)"><i class="ti ti-plug-connected" aria-hidden="true"></i> Verificar</button>' +
            (instalado && IMP.prog ? '<button class="btn sm" onclick="impProgramas(' + i + ',this)"><i class="ti ti-cloud-upload" aria-hidden="true"></i> Publicar programas</button>' : '') : '', atual === 3) +
        passo(hs.length > 0 && !plano.length, ehHotel ? '4. Hotel no banco' : '4. Hotéis',
          (hs.length ? hs.map(function(h){ return aptosTxt(r, h); }).join('<br>') : (ehHotel ? 'Cria o hotel no banco do cliente, com o usuário ADM.' : 'Cadastre os hotéis da rede. Eles entram no banco do cliente na hora.')) +
            (plano.length ? '<br>Do cadastro, falta criar: <b>' + plano.map(function(p){ return esc(p.nome); }).join(', ') + '</b>.' : ''),
          instalado ? (plano.length ? '<button class="btn sm' + (atual === 4 ? ' esc' : '') + '" onclick="impCriarPlano(' + i + ')"><i class="ti ti-building-plus" aria-hidden="true"></i> Criar ' + (plano.length > 1 ? plano.length + ' hotéis' : 'hotel') + ' do cadastro</button>' : '') +
            (ehHotel ? '' : '<button class="btn sm' + (atual === 4 && !plano.length ? ' esc' : '') + '" onclick="hoteis(' + i + ')"><i class="ti ti-building" aria-hidden="true"></i> Hotéis</button>') : '', atual === 4) +
        passo(publicada, '5. Publicar no app', publicada ? 'Código da rede ' + esc(c.codigo) + ' · ' + ((c.numeros || []).length) + ' código(s) de 6 dígitos.' : 'Gera o código da rede e de cada hotel e liga o endereço único da Prumo.',
          instalado ? '<button class="btn sm' + (atual === 5 ? ' esc' : '') + '" onclick="impPublicar(' + i + ',this)"><i class="ti ti-world-upload" aria-hidden="true"></i> ' + (publicada ? 'Atualizar códigos' : 'Publicar') + '</button>' +
            (publicada ? '<button class="btn sm" onclick="impKit(' + i + ')"><i class="ti ti-qrcode" aria-hidden="true"></i> Kit de entrega</button>' : '') : '', atual === 5) +
        passo(monitor, '6. Monitoramento', monitor ? 'Ligado. A central lê a estrutura do banco a cada 6 horas.' : 'Liga a vigilância da estrutura do banco e o alerta de vínculo perdido.',
          instalado && !monitor ? '<button class="btn sm' + (atual === 6 ? ' esc' : '') + '" onclick="impMonitorar(' + i + ',this)"><i class="ti ti-shield-check" aria-hidden="true"></i> Ligar e ler agora</button>' : '', atual === 6) +
        passo(false, '7. Primeiro acesso',
          ehHotel ? 'Abra ' + esc(caminho.replace('https://', '')) + ', entre com o usuário ADM e a senha que você definiu e cadastre apartamentos, áreas e usuários (ou deixe o gerente fazer). As senhas iniciais você define e entrega ao cliente.' :
            'Em Monitoramento, use "Entrar como suporte" no Prumo Controle para criar o login do Dashboard. Em cada hotel, o gerente entra com o usuário ADM e cadastra apartamentos, áreas e usuários. As senhas iniciais você define e entrega ao cliente.',
          publicada && monitor ? '<button class="btn sm' + (atual === 7 ? ' esc' : '') + '" onclick="impIrMonitor()"><i class="ti ti-lifebuoy" aria-hidden="true"></i> Ir para Monitoramento</button>' : '', atual === 7);
      var links = '<div style="font-size:13px;color:var(--mut);margin-top:6px"><i class="ti ti-link" aria-hidden="true"></i> ' +
        '<a href="' + esc(caminho) + '" target="_blank" rel="noopener">' + esc(caminho.replace('https://', '')) + '</a>' + (ehHotel ? '' : ' (Prumo Controle)') +
        (!ehHotel && hs.length ? ' · ' + hs.map(function(h){ return '<a href="' + esc(caminho + h.slug + '/') + '" target="_blank" rel="noopener">' + esc(h.slug) + '/</a>'; }).join(' · ') : '') +
        (publicada ? '' : ' · abre depois de publicar') + '</div>';
      return '<article class="painel" style="margin-top:14px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap">' +
        '<h2 style="margin:0">' + esc(r.nome) + ' <span class="pill ' + (ehHotel ? 'teste' : 'ok') + '" style="vertical-align:middle">' + (ehHotel ? 'Prumo Hotel' : 'Prumo Controle') + '</span></h2>' + pillStatus(r.status) + '</div>' + links +
        '<ol style="list-style:none;margin:10px 0 0;padding:0">' + passos + '</ol>' +
        '<div style="border-top:1px solid var(--s3);padding-top:12px;margin-top:4px;display:flex;justify-content:flex-end">' +
        (IMP.protegidas[r.id] ? '<span style="font-size:13px;color:var(--mut)"><i class="ti ti-lock" aria-hidden="true"></i> Rede protegida: não pode ser encerrada nem excluída pelo Console.</span>' :
          r.status === 'encerrada' ?
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="impDesinstalar(' + i + ')"><i class="ti ti-database-off" aria-hidden="true"></i> Desinstalador</button>' +
            '<button class="btn sm del" onclick="impExcluir(' + i + ')"><i class="ti ti-trash" aria-hidden="true"></i> Excluir rede</button></div>' :
            '<button class="btn sm del" onclick="impEncerrar(' + i + ')"><i class="ti ti-door-exit" aria-hidden="true"></i> Encerrar cliente</button>') +
        '</div></article>';
    }).join('');
    return topo + instal + (R.length ? cards : '<section class="painel" style="margin-top:14px"><div class="vazio">Nenhuma rede ainda. Comece por "Nova rede".</div></section>');
  }

  /* ---------- instalacao automatica (API do Supabase, pela central) ---------- */
  var ETAPAS = [['chaves', 'Ler as chaves públicas do projeto'], ['checar', 'Conferir que o projeto está vazio'], ['instalar', 'Instalar o sistema no banco'], ['conferir', 'Conferir o pareamento com a central'], ['programas', 'Publicar os programas de arquivos e backup']];
  function espera(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }

  window.impAuto = async function(i){
    var r = S.d.redes[i];
    modal('Instalar automaticamente · ' + r.nome, '<div class="vazio">Conferindo a configuração...</div>');
    try {
      var p = await rpc('prumo_auto_pronto', { p_token: S.tk });
      if (!p.token) {
        $('m-c').innerHTML = telaToken();
        return;
      }
      if (!p.instalador) { $('m-c').innerHTML = '<div class="erro">Gere uma versão do instalador antes (no topo da tela de Implantação).</div>'; return; }
      $('m-c').innerHTML = '<div class="vazio">Buscando os projetos que a Prumo enxerga no Supabase...</div>';
      var ped = await rpc('prumo_auto_projetos_pedir', { p_token: S.tk }), lista = null;
      for (var k = 0; k < 10; k++) {
        await espera(1500);
        var res = await rpc('prumo_auto_projetos', { p_token: S.tk, p_pedido: ped.pedido });
        if (res.ok) { lista = res.projetos; break; }
        if (res.erro !== 'aguardando') throw new Error('O Supabase recusou a lista de projetos (' + res.erro + '). Confira o token no cofre.');
      }
      if (!lista) throw new Error('O Supabase não respondeu. Tente de novo.');
      var livres = lista.filter(function(x){ return !x.central && !x.rede; });
      $('m-c').innerHTML =
        '<p style="margin:0 0 10px;font-size:14px;color:var(--mut)">Escolha o projeto que o cliente criou e para o qual convidou a Prumo. Só projetos novos e vazios são aceitos.</p>' +
        (lista.length ? '<div class="tbl-wrap"><table><thead><tr><th></th><th>Projeto</th><th>Código</th><th>Região</th><th>Situação</th></tr></thead><tbody>' +
          lista.map(function(x){
            var bloqueado = x.central || x.rede;
            return '<tr><td><input type="radio" name="imp-ref" value="' + esc(x.ref) + '"' + (bloqueado ? ' disabled' : '') + ' aria-label="' + esc(x.nome) + '"></td>' +
              '<td>' + esc(x.nome) + (x.central ? ' <span class="pill off">central Prumo</span>' : '') + (x.rede ? ' <span class="pill off">' + esc(x.rede) + '</span>' : '') + '</td>' +
              '<td><code>' + esc(x.ref) + '</code></td><td>' + esc(x.regiao || '') + '</td><td>' + esc(x.situacao || '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="vazio">Nenhum projeto visível. O cliente já convidou prumo@athosadm.com.br?</div>') +
        '<div class="campo full" style="margin-top:12px"><label for="imp-ref-m">Ou cole o código do projeto (20 letras e números)</label><input id="imp-ref-m" type="text" maxlength="20" autocomplete="off"></div>' +
        '<div id="imp-msg" style="margin-top:10px"></div>' +
        '<div class="barra-acoes" style="margin-top:14px"><button class="btn pri" id="imp-go"' + '><i class="ti ti-wand" aria-hidden="true"></i> Instalar</button></div>';
      $('imp-go').onclick = function(){
        var sel = document.querySelector('input[name="imp-ref"]:checked');
        var ref = ($('imp-ref-m').value || (sel && sel.value) || '').trim().toLowerCase();
        if (!/^[a-z0-9]{20}$/.test(ref)) { $('imp-msg').innerHTML = '<div class="erro">Escolha um projeto ou cole o código de 20 caracteres.</div>'; return; }
        var nome = (lista.filter(function(x){ return x.ref === ref; })[0] || {}).nome || ref;
        if (!confirmar('Instalar o sistema Prumo no projeto "' + nome + '" e ligá-lo à rede ' + r.nome + '?')) return;
        impAutoRodar(i, ref);
      };
    } catch (e) { $('m-c').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  };

  function telaEtapas(atual, status, detalhe, semProg){
    var idx = ETAPAS.findIndex(function(e){ return e[0] === atual; });
    return '<ol style="list-style:none;margin:0;padding:0">' + ETAPAS.map(function(e, k){
      var falhou = (k === idx && status === 'erro') || (semProg && e[0] === 'programas'), feito = !falhou && (k < idx || status === 'pronto'), agora = k === idx && status === 'andando';
      var ic = feito ? 'ti-circle-check' : agora ? 'ti-loader-2' : falhou ? 'ti-circle-x' : 'ti-circle-dashed';
      var cor = feito ? 'var(--sinal-t)' : falhou ? 'var(--urg)' : agora ? 'var(--noite)' : 'var(--mut)';
      return '<li style="display:flex;gap:10px;align-items:center;padding:8px 0"><i class="ti ' + ic + '" aria-hidden="true" style="font-size:20px;color:' + cor + '"></i><span>' + esc(e[1]) + '</span></li>';
    }).join('') + '</ol>' +
    (status === 'erro' ? '<div class="erro">' + esc(detalhe) + '</div>' : status === 'pronto' ? '<div class="' + (semProg ? 'aviso' : 'okmsg') + '" style="margin-top:12px">' + (semProg ? '<i class="ti ti-alert-triangle" aria-hidden="true"></i><div>' + esc(detalhe) + '</div>' : esc(detalhe)) + '</div>' : '<p style="font-size:13px;color:var(--mut);margin:10px 0 0">' + esc(detalhe || '') + '</p>');
  }

  async function impAutoRodar(i, ref){
    var r = S.d.redes[i];
    $('m-c').innerHTML = telaEtapas('chaves', 'andando', 'Começando...');
    try {
      var a = await rpc('prumo_auto_instalar', { p_token: S.tk, p_rede: r.id, p_ref: ref });
      var st = { status: 'andando', etapa: 'chaves' };
      for (var k = 0; k < 120 && st.status === 'andando'; k++) {
        await espera(2000);
        st = await rpc('prumo_auto_avancar', { p_token: S.tk, p_id: a.id });
        if ($('m-c')) $('m-c').innerHTML = telaEtapas(st.etapa, st.status, st.detalhe, st.status === 'pronto' && st.programas_ok !== true);
      }
      if (st.status === 'pronto') {
        await carregar();
        var idx = S.d.redes.findIndex(function(x){ return x.id === r.id; });
        try { await atualizarRedeCore(idx); } catch (e) {}
        if ($('m-c')) $('m-c').insertAdjacentHTML('beforeend', '<div class="barra-acoes" style="margin-top:14px"><button class="btn pri" onclick="fecharModal();render()">Continuar para Hotéis</button></div>');
      }
    } catch (e) { if ($('m-c')) $('m-c').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  }

  window.impAtualizarInstalador = async function(b){
    b.disabled = true;
    try {
      await rpc('prumo_instalador_atualizar', { p_token: S.tk });
      toast('Lendo a estrutura atual do sistema...');
      var res = null;
      for (var k = 0; k < 10; k++) {
        await new Promise(function(r){ setTimeout(r, 2000); });
        res = await rpc('prumo_instalador_coletar', { p_token: S.tk });
        if (res && (res.ok || res.erro !== 'aguardando')) break;
      }
      if (!res || !res.ok) throw new Error('Não foi possível gerar (' + ((res && res.erro) || 'sem resposta') + ').');
      toast((res.novo ? 'Versão ' + res.versao + ' gerada.' : 'Nada mudou: a versão ' + res.versao + ' continua atual.') + ' Lendo os programas do Vale Verde...');
      try { await progPedir('coletar'); toast('Instalador e programas atualizados.'); }
      catch (e2) { modal('Programas', '<div class="aviso"><i class="ti ti-alert-triangle" aria-hidden="true"></i><div>O instalador do banco está certo (versão ' + res.versao + '), mas os programas não foram lidos.</div></div>' + progErro(e2)); }
      await carregarImp();
    } catch (e) { toast(msgErro(e)); }
    b.disabled = false;
  };

  window.impInstalador = async function(i){
    var r = S.d.redes[i], ref = refDoUrl(r.supabase_url);
    modal('Instalar o sistema · ' + r.nome, '<div class="vazio">Preparando o instalador...</div>');
    try {
      var x = await rpc('prumo_instalador_rede', { p_token: S.tk, p_rede: r.id });
      IMP.sql = x.sql;
      $('m-c').innerHTML =
        '<ol style="margin:0 0 12px;padding-left:20px;font-size:14px;line-height:1.6">' +
        '<li>Entre no Supabase com a conta da Prumo (a que o cliente convidou).</li>' +
        '<li>Abra o SQL Editor do projeto do cliente' + (ref ? ': <a href="https://supabase.com/dashboard/project/' + ref + '/sql/new" target="_blank" rel="noopener">abrir o SQL Editor</a>' : '') + '.</li>' +
        '<li>Clique em <b>Copiar instalador</b> abaixo, cole no editor e clique em Run. Se aparecer um aviso sobre RLS, escolha rodar mesmo assim.</li>' +
        '<li>Deve aparecer "Prumo instalado". Volte aqui e clique em <b>Verificar</b>.</li></ol>' +
        '<div class="aviso info"><i class="ti ti-info-circle" aria-hidden="true"></i><div>Versão ' + x.versao + ' · ' + Math.round(x.sql.length / 1024) + ' KB. Só funciona num projeto novo e vazio. Leva chaves novas e o pareamento com a central (só o hash do token).</div></div>' +
        '<div class="barra-acoes" style="margin-top:14px"><button class="btn" onclick="impBaixar()"><i class="ti ti-file-download" aria-hidden="true"></i> Baixar .sql</button>' +
        '<button class="btn pri" onclick="impCopiar()"><i class="ti ti-copy" aria-hidden="true"></i> Copiar instalador</button></div>';
    } catch (e) { $('m-c').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  };
  window.impCopiar = function(){
    navigator.clipboard.writeText(IMP.sql || '').then(function(){ toast('Instalador copiado. Cole no SQL Editor do cliente.'); }, function(){ toast('Não deu para copiar. Use Baixar .sql.'); });
  };
  window.impBaixar = function(){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([IMP.sql || ''], { type: 'text/plain' }));
    a.download = 'prumo-instalador.sql'; document.body.appendChild(a); a.click(); a.remove();
  };

  window.impVerificar = async function(i, b){
    b.disabled = true;
    try { var tot = await atualizarRedeCore(i); toast('Instalado e respondendo. ' + n(tot.hoteis) + ' hotel(is) no banco.'); render(); }
    catch (e) { toast(msgErro(e)); }
    b.disabled = false;
  };

  window.impPublicar = async function(i, b){
    var r = S.d.redes[i];
    if (!confirmar('Publicar ' + r.nome + ' no app da Prumo? Os códigos passam a abrir o sistema desta rede.')) return;
    b.disabled = true;
    try { IMP.codigos[r.id] = await rpc('prumo_rede_publicar', { p_token: S.tk, p_rede: r.id }); toast('Rede publicada.'); impKit(i); }
    catch (e) { toast(msgErro(e)); }
    b.disabled = false; if (S.v === 'implantar') $('vista').innerHTML = vImplantar();
  };

  window.impMonitorar = async function(i, b){
    var r = S.d.redes[i]; b.disabled = true;
    try {
      await rpc('prumo_monitor_ligar', { p_token: S.tk, p_rede: r.id, p_ligar: true });
      await rpc('prumo_monitor_agora', { p_token: S.tk });
      toast('Monitoramento ligado. Primeira leitura em alguns segundos.');
      await new Promise(function(res){ setTimeout(res, 7000); });
      await rpc('prumo_monitor_coletar', { p_token: S.tk });
      await carregar(); await carregarImp();
    } catch (e) { toast(msgErro(e)); }
    b.disabled = false;
  };

  window.impEncerrar = function(i){
    var r = S.d.redes[i];
    modal('Encerrar cliente · ' + r.nome,
      '<div class="aviso" style="background:var(--urg-bg);color:var(--urg)"><i class="ti ti-door-exit" aria-hidden="true"></i><div>' +
      'Ao encerrar <b>' + esc(r.nome) + '</b>, na hora:<br>· os códigos e o endereço da Prumo param de abrir o sistema (em até 1 minuto);<br>' +
      '· o monitoramento e os alertas desta rede são desligados;<br>· a central apaga o token que dava acesso ao banco do cliente.<br>' +
      'Os dados e fotos continuam no Supabase do cliente. Para voltar, é preciso reinstalar.</div></div>' +
      '<div class="campo full" style="margin-top:12px"><label for="en-mot">Motivo (fica registrado na atividade)</label><input id="en-mot" type="text" placeholder="Ex.: fim de contrato, desacordo contratual"></div>' +
      '<div class="campo full" style="margin-top:12px"><label for="en-nome">Para confirmar, digite o nome da rede: <b>' + esc(r.nome) + '</b></label><input id="en-nome" type="text" autocomplete="off"></div>' +
      '<div class="barra-acoes" style="margin-top:14px"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn del" id="en-b" disabled><i class="ti ti-door-exit" aria-hidden="true"></i> Encerrar cliente</button></div>');
    function ok(){ $('en-b').disabled = $('en-nome').value.trim() !== r.nome || !$('en-mot').value.trim(); }
    $('en-nome').oninput = ok; $('en-mot').oninput = ok;
    $('en-b').onclick = async function(){
      this.disabled = true;
      try {
        var res = await rpc('prumo_cliente_encerrar', { p_token: S.tk, p_rede: r.id, p_confirma: $('en-nome').value.trim(), p_motivo: $('en-mot').value.trim() });
        await carregar();
        $('m-c').innerHTML = '<div class="okmsg">' + esc(r.nome) + ' foi encerrada. O acesso pelo app já está cortado.</div>' +
          '<p style="font-size:14px;margin:14px 0 6px"><b>Falta fazer por fora do Console:</b></p><ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.7">' +
          (res.referencia ?
            '<li>Este banco é o <b>banco de referência do produto</b> (de onde sai o instalador). Ele é da Prumo: <b>não</b> rode o desinstalador nem apague o projeto.</li>' :
            '<li>Se o contrato prevê, rode o <b>Desinstalador</b> no banco do cliente (tira o sistema e mantém os dados).</li>' +
            '<li>No Supabase, entre na organização do cliente e saia dela com a conta prumo@athosadm.com.br (Organization settings > Team > Leave). A partir daí a Prumo não enxerga mais o banco' + (res.banco ? ' <code>' + esc(res.banco) + '</code>' : '') + '.</li>') +
          '<li>Quando quiser limpar a lista, use <b>Excluir rede</b> no cartão dela.</li></ol>' +
          '<div class="barra-acoes" style="margin-top:14px"><button class="btn pri" onclick="fecharModal();render()">Fechar</button></div>';
      } catch (e) { toast(msgErro(e)); this.disabled = false; }
    };
  };

  window.impDesinstalar = async function(i){
    var r = S.d.redes[i];
    modal('Desinstalador · ' + r.nome, '<div class="vazio">Preparando...</div>');
    try {
      IMP.desinst = await rpc('prumo_desinstalador_sql', { p_token: S.tk });
      $('m-c').innerHTML =
        '<div class="aviso"><i class="ti ti-alert-triangle" aria-hidden="true"></i><div>Tira do banco do cliente tudo o que é do sistema Prumo (funções, gatilhos, regras de acesso, tarefas agendadas) e <b>mantém todas as tabelas, dados e fotos</b>. ' +
        'Depois disso, o cliente vê e exporta os dados pelo painel do Supabase dele. Só rode com autorização prevista em contrato. ' +
        '<b>Nunca</b> rode no banco de referência do produto (prumo-demo-vale-verde).</div></div>' +
        '<ol style="margin:12px 0 0;padding-left:20px;font-size:14px;line-height:1.7"><li>Abra o SQL Editor do projeto do cliente' + (refDoUrl(r.supabase_url) ? ' (<code>' + esc(refDoUrl(r.supabase_url)) + '</code>)' : '') + '.</li>' +
        '<li>Cole o desinstalador e clique em Run. Deve aparecer "Sistema Prumo removido. Tabelas e dados mantidos."</li>' +
        '<li>Depois, saia da organização do cliente com a conta da Prumo.</li></ol>' +
        '<div class="barra-acoes" style="margin-top:14px"><button class="btn pri" onclick="impCopiarDesinst()"><i class="ti ti-copy" aria-hidden="true"></i> Copiar desinstalador</button></div>';
    } catch (e) { $('m-c').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  };
  window.impCopiarDesinst = function(){
    navigator.clipboard.writeText(IMP.desinst || '').then(function(){ toast('Desinstalador copiado.'); }, function(){ toast('Não deu para copiar.'); });
  };

  window.impExcluir = function(i){
    var r = S.d.redes[i];
    var ativa = r.status === 'ativa' || r.status === 'suspensa';
    modal('Excluir rede · ' + r.nome,
      '<div class="aviso" style="background:var(--urg-bg);color:var(--urg)"><i class="ti ti-alert-octagon" aria-hidden="true"></i><div>' +
      'Apaga da central o cadastro de <b>' + esc(r.nome) + '</b>: códigos do app, hotéis, monitoramento, alertas e histórico de leituras. Os códigos param de abrir o sistema na hora. ' +
      'O banco do cliente no Supabase <b>não</b> é apagado: os dados do hotel continuam lá. Não dá para desfazer.</div></div>' +
      (ativa ? '<div class="erro">Esta rede está ' + esc(r.status) + '. Mude a situação para Encerrada no cadastro antes de excluir.</div>' :
        '<div class="campo full" style="margin-top:12px"><label for="ex-rede">Para confirmar, digite o nome da rede: <b>' + esc(r.nome) + '</b></label><input id="ex-rede" type="text" autocomplete="off"></div>' +
        '<div class="barra-acoes" style="margin-top:14px"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn del" id="ex-rede-b" disabled><i class="ti ti-trash" aria-hidden="true"></i> Excluir rede</button></div>'));
    if (ativa) return;
    $('ex-rede').oninput = function(){ $('ex-rede-b').disabled = this.value.trim() !== r.nome; };
    $('ex-rede-b').onclick = async function(){
      this.disabled = true;
      try {
        await rpc('prumo_rede_excluir', { p_token: S.tk, p_rede: r.id, p_confirma: $('ex-rede').value.trim() });
        fecharModal(); toast(r.nome + ' foi excluída da central.');
        await carregar(); render();
      } catch (e) { toast(msgErro(e)); this.disabled = false; }
    };
  };

  window.impIrMonitor = function(){ var m = document.querySelector('.nav[data-v="monitor"]'); if (m) m.click(); };

  function carregarQR(){
    return new Promise(function(ok, falha){
      if (window.qrcode) return ok();
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
      s.onload = function(){ ok(); }; s.onerror = function(){ falha(new Error('QR indisponível')); };
      document.head.appendChild(s);
    });
  }
  function qrSvg(texto){
    try { var q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
    catch (e) { return ''; }
  }

  window.impKit = async function(i){
    var r = S.d.redes[i], c = IMP.codigos[r.id];
    if (!c || !c.publicada) { toast('Publique a rede primeiro.'); return; }
    try { await carregarQR(); } catch (e) {}
    var caminho = c.caminho || (SITE + r.slug + '/'), ehHotel = c.produto === 'hotel';
    var linhas = (c.numeros || []).map(function(x){
      var url = x.hotel && !ehHotel ? caminho + x.hotel + '/' : caminho;
      return '<div class="kit-item" style="display:flex;gap:14px;align-items:center;padding:12px 0;border-top:1px solid var(--s3)">' +
        '<div style="width:96px;height:96px;flex:none">' + (window.qrcode ? qrSvg(url) : '') + '</div>' +
        '<div><b>' + esc(x.hotel ? x.nome : 'Rede inteira (gerência)') + '</b><div style="font-size:14px;margin-top:2px">' + esc(url.replace('https://', '')) + '</div>' +
        '<div style="font-size:13px;color:var(--mut);margin-top:2px">Código no app Prumo: <b style="letter-spacing:2px;color:var(--tx,inherit)">' + esc(x.numero) + '</b> · ' + esc(x.hotel ? 'abre direto no hotel' : 'abre a escolha de hotéis e o Dashboard') + '</div></div></div>';
    }).join('');
    modal('Kit de entrega · ' + r.nome,
      '<div id="kit"><p style="font-size:14px;margin:0 0 6px"><b>' + esc(r.nome) + '</b> · ' + (ehHotel ? 'Prumo Hotel' : 'Prumo Controle') + '</p>' +
      '<p style="font-size:13px;color:var(--mut);margin:0 0 8px">No computador: abrir o endereço. No celular: ler o QR e, no menu do navegador, "Adicionar à tela inicial", ou instalar o app Prumo (Google Play) e digitar o código de 6 dígitos.</p>' +
      linhas + '</div>' +
      '<div class="barra-acoes" style="margin-top:14px;flex-wrap:wrap"><button class="btn" onclick="impImprimir()"><i class="ti ti-printer" aria-hidden="true"></i> Imprimir lista</button>' +
      '<button class="btn pri" onclick="impCartela(' + i + ')"><i class="ti ti-id-badge-2" aria-hidden="true"></i> Cartela por hotel (PDF)</button>' +
      '<button class="btn" onclick="impBoasVindas(' + i + ')"><i class="ti ti-mail" aria-hidden="true"></i> E-mail de boas-vindas</button></div>');
  };
  var PLAY = 'https://play.google.com/store/apps/details?id=app.prumo.manutencao';
  // Uma pagina por hotel: codigo grande, QR do endereco e QR do app. "Salvar como PDF" na janela de impressao.
  window.impCartela = async function(i){
    var r = S.d.redes[i], c = IMP.codigos[r.id];
    if (!c || !c.publicada) { toast('Publique a rede primeiro.'); return; }
    try { await carregarQR(); } catch (e) { toast('Não consegui carregar o gerador de QR. Tente de novo.'); return; }
    var caminho = c.caminho || (SITE + r.slug + '/'), ehHotel = c.produto === 'hotel', qrApp = qrSvg(PLAY);
    var pags = (c.numeros || []).map(function(x){
      var url = x.hotel && !ehHotel ? caminho + x.hotel + '/' : caminho;
      var nome = x.hotel ? x.nome : (r.nome + ' · gerência');
      return '<section class="pg"><div class="topo"><div class="marca">prumo<span>.</span></div><div class="sub">Manutenção</div></div>' +
        '<h1>' + esc(nome) + '</h1><p class="lead">' + esc(x.hotel ? 'Sistema de manutenção do hotel' : 'Prumo Controle: escolha de hotéis e Dashboard da rede') + '</p>' +
        '<div class="cod"><div class="rot">Código no App Prumo</div><div class="num">' + esc(String(x.numero).replace(/(\d{3})(\d{3})/, '$1 $2')) + '</div></div>' +
        '<div class="qrs"><div class="q">' + qrApp + '<b>1. Baixe o App Prumo</b><span>Android, na Google Play</span></div>' +
        '<div class="q">' + qrSvg(url) + '<b>Ou abra no navegador</b><span>' + esc(url.replace('https://', '')) + '</span></div></div>' +
        '<ol><li>Instale o App Prumo e digite o código acima na primeira abertura.</li><li>Entre com o seu usuário e senha, passados pelo administrador do hotel.</li>' +
        '<li>Ative o alerta para receber os chamados urgentes no celular.</li></ol>' +
        '<div class="rod">Prumo · Athos Apoio Administrativo · prumo@athosadm.com.br</div></section>';
    }).join('');
    var w = window.open('', '_blank'); if (!w) { toast('Libere pop-ups para imprimir.'); return; }
    w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Prumo · Cartelas · ' + esc(r.nome) + '</title><style>' +
      '@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#0E1116;margin:0}' +
      '.pg{page-break-after:always;break-after:page;min-height:260mm;display:flex;flex-direction:column;padding:6mm 4mm}.pg:last-child{page-break-after:auto;break-after:auto}' +
      '.topo{display:flex;align-items:baseline;gap:10px;border-bottom:2px solid #0E1116;padding-bottom:8px}.marca{font-size:30px;font-weight:800;letter-spacing:-.02em}.marca span{color:#2F8F6B}.sub{font-size:14px;color:#555;text-transform:uppercase;letter-spacing:.12em}' +
      'h1{font-size:34px;margin:26px 0 6px;line-height:1.15}.lead{font-size:16px;color:#444;margin:0 0 22px}' +
      '.cod{border:2px solid #0E1116;border-radius:14px;padding:18px 22px;text-align:center}.rot{font-size:14px;text-transform:uppercase;letter-spacing:.1em;color:#555}.num{font-size:64px;font-weight:800;letter-spacing:.08em;margin-top:4px}' +
      '.qrs{display:flex;gap:18px;margin:24px 0}.q{flex:1;border:1px solid #ccc;border-radius:12px;padding:14px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:4px}.q svg{width:150px;height:150px}.q b{font-size:15px;margin-top:6px}.q span{font-size:12px;color:#555;word-break:break-all}' +
      'ol{font-size:15px;line-height:1.6;padding-left:20px;margin:0}.rod{margin-top:auto;font-size:11px;color:#777;border-top:1px solid #ddd;padding-top:8px}' +
      '</style></head><body>' + pags + '</body></html>');
    w.document.close(); w.focus(); setTimeout(function(){ w.print(); }, 400);
  };
  // Texto pronto para enviar ao cliente. Nao leva senha: a senha do ADM e passada por telefone.
  window.impBoasVindas = function(i){
    var r = S.d.redes[i], c = IMP.codigos[r.id];
    if (!c || !c.publicada) { toast('Publique a rede primeiro.'); return; }
    var caminho = c.caminho || (SITE + r.slug + '/'), ehHotel = c.produto === 'hotel';
    var ger = (c.numeros || []).filter(function(x){ return !x.hotel; })[0];
    var linhas = (c.numeros || []).filter(function(x){ return x.hotel; }).map(function(x){
      return '- ' + x.nome + ': ' + (ehHotel ? caminho : caminho + x.hotel + '/') + ' · código no app: ' + x.numero;
    }).join('\n');
    var assunto = 'Bem-vindo ao Prumo · ' + r.nome;
    var corpo = 'Olá' + (r.contato_nome ? ', ' + r.contato_nome.split(' ')[0] : '') + '!\n\n' +
      'O sistema de manutenção Prumo de ' + r.nome + ' está pronto. Seguem os acessos:\n\n' +
      (ehHotel ? '' : 'Prumo Controle (gerência da rede): ' + caminho + (ger ? ' · código no app: ' + ger.numero : '') + '\n\n') +
      (ehHotel ? 'Hotel:\n' : 'Hotéis:\n') + linhas + '\n\n' +
      'No celular: instale o App Prumo pela Google Play (' + PLAY + ') e digite o código do hotel na primeira abertura. No computador, use o endereço do hotel.\n\n' +
      'Primeiro acesso: cada hotel tem o usuário ADM, com a senha que combinamos por telefone. Com ele, o administrador cadastra a equipe, os apartamentos e as áreas.\n\n' +
      'Em anexo vão as cartelas com os códigos e QR de cada hotel, para deixar na manutenção e na recepção.\n\n' +
      'Qualquer dúvida, é só responder este e-mail.\n\nAbraço,\nEquipe Prumo\nprumo@athosadm.com.br';
    modal('E-mail de boas-vindas · ' + r.nome,
      '<div class="campo full"><label for="bv-para">Para</label><input id="bv-para" type="email" value="' + esc(r.contato_email || '') + '"></div>' +
      '<div class="campo full" style="margin-top:10px"><label for="bv-ass">Assunto</label><input id="bv-ass" type="text" value="' + esc(assunto) + '"></div>' +
      '<div class="campo full" style="margin-top:10px"><label for="bv-txt">Mensagem</label><textarea id="bv-txt" rows="14" style="width:100%;height:320px;font:inherit;padding:10px;border:1px solid var(--s3);border-radius:8px">' + esc(corpo) + '</textarea></div>' +
      '<p style="font-size:13px;color:var(--mut);margin-top:8px">A senha do ADM não vai no e-mail. Anexe o PDF das cartelas antes de enviar.</p>' +
      '<div class="barra-acoes" style="margin-top:12px;flex-wrap:wrap"><button class="btn" id="bv-cp"><i class="ti ti-copy" aria-hidden="true"></i> Copiar texto</button>' +
      '<button class="btn pri" id="bv-gm"><i class="ti ti-brand-gmail" aria-hidden="true"></i> Abrir no Gmail</button></div>');
    $('bv-cp').onclick = function(){ navigator.clipboard.writeText($('bv-txt').value).then(function(){ toast('Texto copiado.'); }, function(){ toast('Não consegui copiar.'); }); };
    $('bv-gm').onclick = function(){
      var u = 'https://mail.google.com/mail/?view=cm&fs=1' + ($('bv-para').value ? '&to=' + encodeURIComponent($('bv-para').value) : '') +
        '&su=' + encodeURIComponent($('bv-ass').value) + '&body=' + encodeURIComponent($('bv-txt').value);
      window.open(u, '_blank', 'noopener');
    };
  };
  window.impImprimir = function(){
    var k = $('kit'); if (!k) return;
    var w = window.open('', '_blank'); if (!w) { toast('Libere pop-ups para imprimir.'); return; }
    w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Prumo · Kit de entrega</title>' +
      '<style>body{font-family:Inter,system-ui,sans-serif;color:#0E1116;margin:32px}h1{font-size:22px;margin:0 0 12px}.kit-item{break-inside:avoid}svg{width:96px;height:96px}</style></head><body>' +
      '<h1>Prumo · Manutenção</h1>' + k.innerHTML + '</body></html>');
    w.document.close(); w.focus(); setTimeout(function(){ w.print(); }, 300);
  };
  /* ---------- cadastro: Prumo Controle (rede) ou Prumo Hotel (hotel/pousada) ---------- */
  function slugDe(t, prefixo){
    var s = String(t || '');
    if (prefixo && s.toLowerCase().indexOf(prefixo.trim().toLowerCase()) === 0) s = s.slice(prefixo.trim().length);
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }
  var NR = null;

  window.redeForm = async function(i){
    var novo = i == null, r = novo ? {} : S.d.redes[i];
    if (!novo && !IMP.extra[r.id]) { try { IMP.extra = (await rpc('prumo_redes_extra', { p_token: S.tk })) || {}; } catch (e) {} }
    var ex = novo ? {} : (IMP.extra[r.id] || {});
    NR = { r: r, novo: novo, produto: ex.produto || 'controle', slugMexido: !novo,
      plano: (ex.hoteis_plano || []).map(function(h){ return { nome: h.nome, slug: h.slug, aptos: h.aptos || '', mexido: true }; }) };
    if (NR.produto === 'controle' && !NR.plano.length) NR.plano.push({ nome: '', slug: '', aptos: '', mexido: false });
    var st = ['teste','ativa','suspensa','encerrada'].map(function(s){ return '<option value="' + s + '"' + ((r.status || 'teste') === s ? ' selected' : '') + '>' + { teste: 'Em teste', ativa: 'Ativa', suspensa: 'Suspensa', encerrada: 'Encerrada' }[s] + '</option>'; }).join('');
    function opc(v, tit, txt){
      return '<label style="flex:1;min-width:220px;border:1px solid var(--s3);border-radius:12px;padding:12px 14px;cursor:pointer;display:flex;gap:10px;align-items:flex-start" id="r-op-' + v + '">' +
        '<input type="radio" name="r-prod" value="' + v + '"' + (NR.produto === v ? ' checked' : '') + ' style="margin-top:3px">' +
        '<span><b>' + tit + '</b><br><span style="font-size:13px;color:var(--mut)">' + txt + '</span></span></label>';
    }
    modal(novo ? 'Novo cliente' : 'Editar cliente · ' + r.nome,
      '<form class="form" id="f-rede">' +
      '<div class="full" style="display:flex;gap:10px;flex-wrap:wrap">' +
        opc('controle', 'Prumo Controle', 'Rede com Dashboard e vários hotéis. Cada hotel tem o próprio sistema.') +
        opc('hotel', 'Prumo Hotel', 'Hotel ou pousada independente. O endereço abre direto o sistema do hotel.') + '</div>' +
      '<div class="full rot" style="margin-top:8px">Cliente</div>' +
      campo('r-nome', NR.produto === 'hotel' ? 'Nome do hotel ou pousada' : 'Nome da rede', r.nome, 'text', { attrs: 'required minlength="4"' }) +
      campo('r-slug', 'Identificador (endereço)', r.slug, 'text', { attrs: (novo ? '' : 'disabled ') + 'pattern="[a-z0-9][a-z0-9-]{1,39}" required', dica: 'Minúsculas e hífen. Não muda depois.' }) +
      '<div class="full" id="r-link" style="font-size:14px;margin-top:-4px"></div>' +
      campo('r-curto', 'Nome curto no sistema', ex.nome_curto || '', 'text', { dica: 'Topo do sistema e ícone do celular. Ex.: Laghetto R3. Vazio usa o nome.' }) +
      '<div class="so-rede">' + campo('r-pref', 'Prefixo dos hotéis', ex.prefixo_hoteis || '', 'text', { dica: 'Ex.: "Laghetto ". É tirado do endereço de cada hotel.' }) + '</div>' +
      '<div class="so-hotel">' + campo('r-aptos', 'Apartamentos contratados', (NR.produto === 'hotel' && NR.plano[0]) ? NR.plano[0].aptos : '', 'number', { attrs: 'min="1" max="5000"', dica: 'O Console avisa se o hotel cadastrar mais que isso.' }) + '</div>' +
      campo('r-cid', 'Cidade', r.cidade) +
      campo('r-cn', 'Contato', r.contato_nome) + campo('r-ce', 'E-mail do contato', r.contato_email, 'email') +
      campo('r-cf', 'Telefone', r.contato_fone, 'tel') +
      '<div class="full rot" style="margin-top:8px">Contrato</div>' +
      '<div class="campo"><label for="r-st">Situação</label><select id="r-st">' + st + '</select></div>' +
      campo('r-pl', 'Plano', r.plano || 'licenca') + campo('r-val', 'Valor da licença (R$)', r.valor_licenca, 'number', { attrs: 'min="0" step="0.01"' }) +
      '<div class="so-rede">' + campo('r-lim', 'Hotéis contratados', r.limite_hoteis, 'number', { attrs: 'min="0" step="1"', dica: 'Vazio = sem limite.' }) + '</div>' +
      campo('r-cui', 'Plano de cuidado até', r.cuidado_ate, 'date') +
      '<div class="full so-rede"><div class="rot" style="margin-top:8px">Hotéis da rede</div>' +
        '<p style="font-size:13px;color:var(--mut);margin:4px 0 8px">Nome, apartamentos contratados e identificador. São criados no banco do cliente depois da instalação, num clique. Só a Prumo inclui hotéis novos.</p>' +
        '<div id="r-hoteis"></div><button type="button" class="btn sm" id="r-hadd" style="margin-top:6px"><i class="ti ti-plus" aria-hidden="true"></i> Hotel</button></div>' +
      '<div class="full rot" style="margin-top:8px">Banco e fotos do cliente</div>' +
      campo('r-url', 'URL do Supabase do cliente', r.supabase_url, 'url', { full: true, dica: 'Ex.: https://xxxx.supabase.co. Pode ficar vazio: a instalação automática preenche.' }) +
      campo('r-key', 'Chave pública (anon) do Supabase', '', 'text', { full: true, dica: novo ? 'Pode ficar vazia: a instalação automática preenche.' : 'Deixe vazio para manter a atual.' }) +
      campo('r-drive', 'Endereço do Drive (Apps Script de fotos)', ex.drive_url || '', 'url', { full: true, dica: 'https://script.google.com/macros/s/.../exec, publicado na conta Google do cliente. Pode ficar para depois.' }) +
      '<div class="campo full"><label for="r-obs">Observações</label><textarea id="r-obs">' + esc(r.obs || '') + '</textarea></div>' +
      '<label class="chk full"><input type="checkbox" id="r-site"' + (r.mostrar_no_site ? ' checked' : '') + '> Mostrar como case no site (só com autorização do cliente)</label>' +
      '<div class="full" id="r-msg"></div>' +
      '<div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" type="submit">' + (novo ? 'Cadastrar cliente' : 'Salvar') + '</button></div></form>');

    function linhaH(h, k){
      return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">' +
        '<input type="text" placeholder="Nome do hotel" value="' + esc(h.nome) + '" data-k="' + k + '" data-c="nome" style="flex:2;padding:9px 11px;border:1px solid var(--s3);border-radius:8px;font:inherit;min-width:0" aria-label="Nome do hotel ' + (k + 1) + '">' +
        '<input type="number" min="1" max="5000" placeholder="aptos" value="' + esc(h.aptos || '') + '" data-k="' + k + '" data-c="aptos" style="width:90px;padding:9px 11px;border:1px solid var(--s3);border-radius:8px;font:inherit" aria-label="Apartamentos contratados do hotel ' + (k + 1) + '">' +
        '<input type="text" placeholder="identificador" value="' + esc(h.slug) + '" data-k="' + k + '" data-c="slug" style="flex:1;padding:9px 11px;border:1px solid var(--s3);border-radius:8px;font:inherit;min-width:0" aria-label="Identificador do hotel ' + (k + 1) + '">' +
        '<button type="button" class="btn sm del" data-del="' + k + '" aria-label="Tirar hotel ' + (k + 1) + '"><i class="ti ti-x" aria-hidden="true"></i></button></div>';
    }
    function desenhaH(){ $('r-hoteis').innerHTML = NR.plano.map(linhaH).join(''); }
    function atualiza(){
      var p = NR.produto, slug = $('r-slug').value.trim();
      document.querySelectorAll('#f-rede .so-rede').forEach(function(e){ e.style.display = p === 'hotel' ? 'none' : ''; });
      document.querySelectorAll('#f-rede .so-hotel').forEach(function(e){ e.style.display = p === 'hotel' ? '' : 'none'; });
      ['controle', 'hotel'].forEach(function(v){ var l = $('r-op-' + v); l.style.borderColor = p === v ? 'var(--noite)' : 'var(--s3)'; l.style.background = p === v ? 'var(--s1, transparent)' : ''; });
      document.querySelector('label[for="r-nome"]').textContent = p === 'hotel' ? 'Nome do hotel ou pousada' : 'Nome da rede';
      var base = SITE + (slug || 'identificador') + '/';
      $('r-link').innerHTML = '<i class="ti ti-link" aria-hidden="true"></i> Endereço: <b>' + esc(base.replace('https://', '')) + '</b>' +
        (p === 'hotel' ? ' (abre direto o sistema do hotel)' : ' (Prumo Controle)' +
          (NR.plano.filter(function(h){ return h.slug; }).length ? '<br><span style="color:var(--mut);font-size:13px">Hotéis: ' + NR.plano.filter(function(h){ return h.slug; }).map(function(h){ return esc((base + h.slug + '/').replace('https://', '')); }).join(' · ') + '</span>' : ''));
    }
    desenhaH(); atualiza();
    document.querySelectorAll('input[name="r-prod"]').forEach(function(x){ x.onchange = function(){ NR.produto = this.value; if (NR.produto === 'controle' && !NR.plano.length) { NR.plano.push({ nome: '', slug: '', aptos: '', mexido: false }); desenhaH(); } atualiza(); }; });
    if (novo) {
      $('r-nome').addEventListener('input', function(){ if (!NR.slugMexido) $('r-slug').value = slugDe(this.value); atualiza(); });
      $('r-slug').addEventListener('input', function(){ NR.slugMexido = true; atualiza(); });
    }
    $('r-hoteis').addEventListener('input', function(e){
      var k = +e.target.dataset.k, c = e.target.dataset.c; if (isNaN(k)) return;
      var h = NR.plano[k];
      if (c === 'aptos') { h.aptos = e.target.value; return; }
      if (c === 'nome') { h.nome = e.target.value; if (!h.mexido) { h.slug = slugDe(h.nome, $('r-pref').value); var o = document.querySelector('#r-hoteis input[data-k="' + k + '"][data-c="slug"]'); if (o) o.value = h.slug; } }
      else { h.slug = e.target.value.trim(); h.mexido = true; }
      atualiza();
    });
    $('r-hoteis').addEventListener('click', function(e){ var b = e.target.closest('[data-del]'); if (!b) return; NR.plano.splice(+b.dataset.del, 1); desenhaH(); atualiza(); });
    $('r-hadd').onclick = function(){ NR.plano.push({ nome: '', slug: '', aptos: '', mexido: false }); desenhaH(); atualiza(); var l = document.querySelectorAll('#r-hoteis input[data-c="nome"]'); if (l.length) l[l.length - 1].focus(); };

    $('f-rede').addEventListener('submit', async function(ev){
      ev.preventDefault(); var bt = ev.target.querySelector('.btn.pri'); bt.disabled = true; $('r-msg').innerHTML = '';
      var p = NR.produto, nome = $('r-nome').value.trim(), slug = novo ? $('r-slug').value.trim() : r.slug;
      var plano = p === 'hotel' ? [{ slug: slug, nome: nome, aptos: $('r-aptos').value }] :
        NR.plano.filter(function(h){ return h.nome.trim() || h.slug; }).map(function(h){ return { slug: h.slug, nome: h.nome.trim(), aptos: String(h.aptos || '') }; });
      var semAptos = plano.filter(function(h){ return !(+h.aptos >= 1); });
      if (semAptos.length) { $('r-msg').innerHTML = '<div class="erro">Informe os apartamentos contratados' + (p === 'hotel' ? '.' : ' de: ' + esc(semAptos.map(function(h){ return h.nome || h.slug; }).join(', ')) + '.') + '</div>'; bt.disabled = false; return; }
      var d = { id: r.id || '', nome: nome, slug: slug, nome_publico: r.nome_publico || '', cidade: $('r-cid').value, contato_nome: $('r-cn').value,
        contato_email: $('r-ce').value, contato_fone: $('r-cf').value, status: $('r-st').value, plano: $('r-pl').value,
        valor_licenca: $('r-val').value, limite_hoteis: p === 'hotel' ? '1' : $('r-lim').value, cuidado_ate: $('r-cui').value,
        supabase_url: $('r-url').value.trim(), anon_key: $('r-key').value.trim(), sistema_url: r.sistema_url || '', dashboard_url: r.dashboard_url || '',
        obs: $('r-obs').value, mostrar_no_site: $('r-site').checked };
      try {
        var res = await rpc('prumo_rede_salvar', { p_token: S.tk, d: d });
        var id = (res && res.id) || r.id;
        await rpc('prumo_rede_extra_salvar', { p_token: S.tk, p_rede: id, d: { produto: p, drive_url: $('r-drive').value.trim(),
          nome_curto: $('r-curto').value, prefixo_hoteis: p === 'hotel' ? '' : $('r-pref').value, hoteis_plano: plano } });
        await carregar();
        try { IMP.extra = (await rpc('prumo_redes_extra', { p_token: S.tk })) || {}; } catch (e) {}
        fecharModal();
        S.v = 'implantar';
        document.querySelectorAll('.nav[data-v]').forEach(function(x){ x.classList.toggle('on', x.dataset.v === 'implantar'); });
        render();
        toast(novo ? 'Cliente cadastrado. Próximo passo: o banco no Supabase.' : 'Cadastro salvo.');
      } catch (e) { $('r-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; bt.disabled = false; }
    });
  };

  /* ao abrir os Hotéis de uma rede, traz os contratos de apartamentos */
  var hoteisAntes = window.hoteis;
  if (typeof hoteisAntes === 'function') window.hoteis = async function(i, msg){
    try { IMP.contr = (await rpc('prumo_contratos', { p_token: S.tk })) || {}; } catch (e) {}
    try { if (!Object.keys(IMP.extra).length) IMP.extra = (await rpc('prumo_redes_extra', { p_token: S.tk })) || {}; } catch (e) {}
    var out = hoteisAntes(i, msg);
    try {
      var r = S.d.redes[i], viv = (r.hoteis || []).filter(function(h){ return !h.lixeira; });
      var th = document.querySelector('#m-c table thead th.n'); if (th) th.textContent = 'Aptos / contrato';
      var linhas = document.querySelectorAll('#m-c table')[0].querySelectorAll('tbody tr');
      viv.forEach(function(h, k){
        var td = linhas[k] && linhas[k].querySelectorAll('td.n')[0]; if (!td) return;
        var c = IMP.contr[r.id + '/' + h.slug], a = Number(h.aptos) || 0;
        td.innerHTML = c ? '<span style="' + (a > c ? 'color:var(--urg);font-weight:700' : '') + '">' + a + ' / ' + c + '</span>' + (a > c ? '<div class="sync" style="color:var(--urg)">acima do contrato</div>' : '') : a + ' / <span style="color:var(--mut)">sem</span>';
      });
    } catch (e) {}
    return out;
  };

  /* hotel avulso (Hotéis da rede): identificador sem o prefixo e endereço pelo caminho */
  window.hotelForm = function(k){
    var r = S.d.redes[HR], h = k >= 0 ? r.hoteis[k] : null, ex = IMP.extra[r.id] || {};
    modal(h ? 'Editar hotel' : 'Adicionar hotel · ' + r.nome, '<form class="form" id="f-hot">' +
      campo('h-nome', 'Nome do hotel', h ? h.nome : '', 'text', { attrs: 'required minlength="4"' }) +
      campo('h-slug', 'Identificador', h ? h.slug : '', 'text', { attrs: (h ? 'disabled ' : '') + 'pattern="[a-z0-9][a-z0-9-]{1,39}" required', dica: 'Vira o endereço do hotel. Não muda depois.' }) +
      campo('h-aptos', 'Apartamentos contratados', h ? (IMP.contr[r.id + '/' + h.slug] || '') : '', 'number', { attrs: 'min="1" max="5000"' + (h ? '' : ' required'), dica: h ? 'Hoje com ' + (Number(h.aptos) || 0) + ' cadastrados. O Console avisa se passar do contratado.' : 'O Console avisa se o hotel cadastrar mais que isso.' }) +
      (h ? '<label class="chk full"><input type="checkbox" id="h-at"' + (h.ativo ? ' checked' : '') + '> Hotel ativo</label>' :
        campo('h-adm', 'Senha do usuário ADM do hotel', '', 'password', { attrs: 'minlength="8" required autocomplete="new-password"', dica: 'O gerente entra com usuário ADM e essa senha. Mínimo 8 caracteres.' }) +
        '<div class="aviso info full"><i class="ti ti-info-circle" aria-hidden="true"></i><div id="h-end">O hotel entra na hora no menu e no Dashboard da rede, com o sistema limpo.</div></div>') +
      '<div class="full" id="h-msg"></div><div class="full barra-acoes"><button type="button" class="btn" onclick="hoteis(HR)">Voltar</button><button class="btn pri" type="submit">' + (h ? 'Salvar' : 'Adicionar hotel') + '</button></div></form>');
    if (!h) {
      var mexido = false;
      var mostra = function(){ $('h-end').innerHTML = 'O hotel entra na hora no menu e no Dashboard da rede, com o sistema limpo. Endereço: <b>' + esc((SITE + r.slug + '/' + ($('h-slug').value || 'identificador') + '/').replace('https://', '')) + '</b>'; };
      $('h-nome').addEventListener('input', function(){ if (!mexido) $('h-slug').value = slugDe(this.value, ex.prefixo_hoteis || ''); mostra(); });
      $('h-slug').addEventListener('input', function(){ mexido = true; mostra(); });
      mostra();
    }
    $('f-hot').addEventListener('submit', async function(ev){
      ev.preventDefault(); var bt = ev.target.querySelector('.btn.pri'); bt.disabled = true;
      var nome = $('h-nome').value.trim(), slug = h ? h.slug : $('h-slug').value.trim();
      try {
        if (!h && r.limite_hoteis) { var at = (r.hoteis || []).filter(function(x){ return x.ativo && !x.lixeira; }).length; if (at >= r.limite_hoteis && !confirmar('A licença cobre ' + r.limite_hoteis + ' hotéis e já há ' + at + ' em uso. Adicionar mesmo assim?')) { bt.disabled = false; return; } }
        var aptos = $('h-aptos').value ? parseInt($('h-aptos').value, 10) : null;
        if (!h && !(aptos >= 1)) throw new Error('Informe os apartamentos contratados.');
        await redeRpc(r, 'prumo_hotel_salvar', { h_slug: slug, h_nome: nome, h_ativo: h ? $('h-at').checked : true, h_novo: !h, p_adm_senha: h ? null : $('h-adm').value });
        await rpc('prumo_registrar', { p_token: S.tk, p_rede: r.id, p_acao: h ? 'hotel_editado' : 'hotel_adicionado', p_det: { hotel: nome, slug: slug } });
        if (aptos >= 1 || (h && IMP.contr[r.id + '/' + slug])) {
          await rpc('prumo_contrato_salvar', { p_token: S.tk, p_rede: r.id, p_hotel: slug, p_aptos: aptos >= 1 ? aptos : null });
          if (aptos >= 1) IMP.contr[r.id + '/' + slug] = aptos; else delete IMP.contr[r.id + '/' + slug];
        }
        await atualizarRedeCore(HR); render(); hoteis(HR, h ? 'Hotel salvo.' : nome + ' adicionado.');
      } catch (e) { $('h-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; bt.disabled = false; }
    });
  };

  /* cria no banco do cliente os hotéis que vieram do cadastro */
  window.impCriarPlano = function(i){
    var r = S.d.redes[i], ex = IMP.extra[r.id] || {};
    var falta = (ex.hoteis_plano || []).filter(function(p){ return !(r.hoteis || []).some(function(h){ return h.slug === p.slug; }); });
    if (!falta.length) { toast('Nada a criar.'); return; }
    modal('Criar ' + (falta.length > 1 ? 'hotéis' : 'hotel') + ' · ' + r.nome,
      '<ul style="margin:0 0 12px;padding-left:20px;font-size:14px;line-height:1.7">' + falta.map(function(p){
        return '<li><b>' + esc(p.nome) + '</b> · ' + esc((SITE + r.slug + '/' + (ex.produto === 'hotel' ? '' : p.slug + '/')).replace('https://', '')) + '</li>'; }).join('') + '</ul>' +
      '<form class="form" id="f-plano">' +
      campo('pl-s', 'Senha inicial do usuário ADM' + (falta.length > 1 ? ' (vale para os ' + falta.length + ' hotéis)' : ''), '', 'password', { full: true, attrs: 'minlength="8" required autocomplete="new-password"', dica: 'O gerente entra com usuário ADM e essa senha e troca depois. Mínimo 8 caracteres.' }) +
      campo('pl-c', 'Repita a senha', '', 'password', { full: true, attrs: 'minlength="8" required autocomplete="new-password"' }) +
      '<div class="full" id="pl-msg"></div><div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" type="submit"><i class="ti ti-building-plus" aria-hidden="true"></i> Criar</button></div></form>');
    $('f-plano').addEventListener('submit', async function(ev){
      ev.preventDefault(); var bt = ev.target.querySelector('.btn.pri'), m = $('pl-msg');
      if ($('pl-s').value !== $('pl-c').value) { m.innerHTML = '<div class="erro">As senhas não conferem.</div>'; return; }
      bt.disabled = true; var feitos = [], erros = [];
      for (var k = 0; k < falta.length; k++) {
        var p = falta[k];
        m.innerHTML = '<div class="vazio">Criando ' + esc(p.nome) + ' (' + (k + 1) + ' de ' + falta.length + ')...</div>';
        try {
          await redeRpc(r, 'prumo_hotel_salvar', { h_slug: p.slug, h_nome: p.nome, h_ativo: true, h_novo: true, p_adm_senha: $('pl-s').value });
          await rpc('prumo_registrar', { p_token: S.tk, p_rede: r.id, p_acao: 'hotel_adicionado', p_det: { hotel: p.nome, slug: p.slug, origem: 'cadastro' } });
          feitos.push(p.nome);
        } catch (e) { var t = msgErro(e); if (/ja existe/.test(t)) feitos.push(p.nome); else erros.push(p.nome + ': ' + t); }
      }
      try { await atualizarRedeCore(i); } catch (e) {}
      await carregarImp(); render();
      m.innerHTML = (feitos.length ? '<div class="okmsg">Criado' + (feitos.length > 1 ? 's' : '') + ': ' + esc(feitos.join(', ')) + '.</div>' : '') +
        (erros.length ? '<div class="erro">' + esc(erros.join(' · ')) + '</div>' : '');
      bt.disabled = false; bt.textContent = 'Fechar'; bt.onclick = function(e){ e.preventDefault(); fecharModal(); };
    });
  };
})();
