/* Prumo Console: o que fazer hoje, clientes, ficha do cliente, cliente novo pelo link do Supabase, ajustes e atividade. */
(function(){
  var SITE = 'https://athosadm.com.br/prumo/', DEMO = 'vale-verde-demo', CENTRAL = 'aeviragcoynacgclgzzi';
  function R(){ return S.d.redes || []; }
  function porId(id){ return R().filter(function(r){ return r.id === id; })[0]; }
  function idx(id){ return R().findIndex(function(r){ return r.id === id; }); }
  function ex(r){ return (S.a.extra || {})[r.id] || {}; }
  function cod(r){ return (S.a.codigos || {})[r.id] || {}; }
  function mon(r){ return ((S.a.monitor || {}).redes || []).filter(function(m){ return m.rede_id === r.id; })[0] || {}; }
  function prog(r){ return ((S.a.programas || {}).redes || {})[r.id]; }
  function docs(r){ return ((S.a.contratos || {}).contratos || []).filter(function(c){ return c.rede_id === r.id; }); }
  function parcelas(){ return (S.a.contratos || {}).parcelas || []; }
  function vivos(r){ return (r.hoteis || []).filter(function(h){ return h.ativo && !h.lixeira; }); }
  function proprio(r){ return !!(r.sistema_url && r.sistema_url.indexOf('prumo-app.prumo-4cc.workers.dev') < 0 && !cod(r).publicada); }
  function instalado(r){ return !!(r.conectada && r.ultima_leitura); } // so com leitura real do banco, nao por ter link e chave
  function faltaCriar(r){ return (ex(r).hoteis_plano || []).filter(function(p){ return !(r.hoteis || []).some(function(h){ return h.slug === p.slug; }); }); }
  function semNumero(r){ var N = (cod(r).numeros || []).map(function(x){ return x.hotel; }); return vivos(r).filter(function(h){ return N.indexOf(h.slug) < 0; }); }
  function produto(r){ return r.produto === 'hotel' ? (r.categoria === 'pousada' ? 'Pousada' : 'Hotel') : 'Rede'; }
  function refDe(t){ t = String(t || '').trim(); var m = /([a-z0-9]{20})\.supabase\./.exec(t) || /\/project\/([a-z0-9]{20})/.exec(t) || /^([a-z0-9]{20})$/.exec(t); return m ? m[1] : ''; }
  function dias(v){ return Math.floor((Date.now() - new Date(v).getTime()) / 864e5); }
  function ateDias(v){ return Math.ceil((new Date(String(v).length <= 10 ? v + 'T23:59:59' : v).getTime() - Date.now()) / 864e5) - (String(v).length <= 10 ? 1 : 0); }
  function pl(q, um, mais){ return n(q) + ' ' + (q === 1 ? um : mais); }
  function espera(ms){ return new Promise(function(f){ setTimeout(f, ms); }); }
  function ic(i){ return '<i class="ti ' + i + '" aria-hidden="true"></i>'; }
  window.redePorId = porId; window.ateDias = ateDias;

  /* ---------- caminho de cada cliente ---------- */
  function passos(r){
    var K = docs(r), c = cod(r), g = prog(r);
    return [
      { k: 'contrato', t: 'Contrato assinado', ok: K.some(function(d){ return d.status === 'assinado'; }) },
      { k: 'banco', t: 'Banco do cliente ligado', ok: !!r.supabase_url },
      { k: 'sistema', t: 'Sistema instalado', ok: instalado(r) },
      { k: 'programas', t: 'Programas de arquivos e backup', ok: !!(g && g.atual) },
      { k: 'hoteis', t: r.produto === 'hotel' ? 'Hotel criado' : 'Hotéis criados', ok: vivos(r).length > 0 && !faltaCriar(r).length },
      { k: 'app', t: 'Endereço e códigos no ar', ok: !!c.publicada && !semNumero(r).length },
      { k: 'monitor', t: 'Monitoramento ligado', ok: !!r.monitorar },
      { k: 'uso', t: 'Equipe do cliente já entrou', ok: ((mon(r).painel || {}).hoteis || []).some(function(h){ return h.ultimo_acesso; }) }
    ].filter(function(p){ return !(p.k === 'contrato' && r.slug === DEMO); });
  }
  function pendentesAuto(r){ return passos(r).filter(function(p){ return !p.ok && p.k !== 'contrato' && p.k !== 'uso'; }); }
  function proximo(r){
    if (proprio(r) || r.status === 'encerrada' || r.status === 'suspensa') return null;
    var P = pendentesAuto(r), semDoc = r.slug !== DEMO && !docs(r).length;
    var cx = CX(r.id);
    if (cx && !instalado(r)) return { g: cx.status === 'aguardando' || cx.status === 'senhas' ? 2 : 1, t: (CXS[cx.status] || ['Instalando pelo link do cliente'])[0], b: cx.status === 'vencida' ? 'Gerar outro' : 'Ver o link', f: "cxGerar('" + r.id + "')" };
    if (semDoc && !r.supabase_url) return { t: 'Falta o contrato', b: 'Fazer contrato', f: "fxContrato('" + r.id + "')" };
    if (P.length) return { t: P.length === 1 ? 'Falta: ' + P[0].t.toLowerCase() : 'Faltam ' + P.length + ' passos para entrar no ar', b: instalado(r) ? 'Concluir' : 'Colocar no ar', f: "fxAr('" + r.id + "')" };
    if (semDoc) return { t: 'No ar sem contrato', b: 'Fazer contrato', f: "fxContrato('" + r.id + "')" };
    return null;
  }
  window.fxContrato = function(id){
    var r = porId(id), p = (S.a.propostas || []).filter(function(x){ return x.rede_id === id; })[0];
    ctForm(null, { rede_id: id, tipo: r.produto === 'hotel' ? 'contrato_hotel' : 'contrato_controle', proposta: p && p.id });
  };
  window.fxAditivo = function(id){ ctForm(null, { rede_id: id, tipo: 'aditivo_inclusao' }); };

  /* ---------- hoje ---------- */
  function pendencias(){
    var L = [], a = S.a, K = (a.contratos || {}).contratos || [], cfg = (a.contratos || {}).config || {}, D = (a.demos || {}).lista || [], dl = a.demo_leads || {};
    function add(g, i, t, s, b, f){ L.push({ g: g, i: i, t: t, s: s, b: b, f: f }); }
    ((a.monitor || {}).alertas || []).forEach(function(x){
      if (x.tipo === 'parcela_atrasada') return;
      if (x.tipo === 'aptos_acima') add(0, 'ti-building', x.titulo, 'Precisa de aditivo ou de acerto no cadastro de apartamentos.', 'Fazer aditivo', "fxAditivo('" + x.rede_id + "')");
      else add(x.nivel === 'alto' ? 0 : x.nivel === 'medio' ? 1 : 2, 'ti-shield-exclamation', x.titulo, (x.detalhe && x.detalhe.texto ? x.detalhe.texto.replace(/\.?$/, '. ') : '') + 'Desde ' + dt(x.em), 'Ver', "ir('monitor')");
    });
    parcelas().forEach(function(p){
      var c = K.filter(function(k){ return k.id === p.contrato_id; })[0]; if (!c || p.paga_em || (c.status !== 'enviado' && c.status !== 'assinado')) return;
      var f = ateDias(p.vencimento), r = porId(c.rede_id) || {}, q = 'Parcela ' + p.n + ' de ' + c.parcelas_n + ' · ' + brl(p.valor);
      if (f < 0) add(-f >= 15 ? 0 : 1, 'ti-cash', r.nome + ': parcela atrasada há ' + pl(-f, 'dia', 'dias'), q + (-f >= 30 && r.status === 'ativa' ? '. Pelo contrato, o acesso já pode ser suspenso.' : ''), 'Abrir', "ctAbrir('" + c.id + "')");
      else if (f <= 5) add(2, 'ti-cash', r.nome + ': parcela vence ' + (f === 0 ? 'hoje' : 'em ' + pl(f, 'dia', 'dias')), q, 'Abrir', "ctAbrir('" + c.id + "')");
    });
    (a.leads || []).filter(function(l){ return l.status === 'novo'; }).forEach(function(l){ add(1, 'ti-user-plus', 'Contato novo: ' + l.nome + (l.empresa ? ' · ' + l.empresa : ''), 'Chegou em ' + dt(l.em), 'Responder', 'fxContato(' + l.id + ')'); });
    D.forEach(function(d){
      var f = ateDias(d.expira_em), p = dl[d.id] && fxPropDoLead(dl[d.id]);
      if (d.bloqueado || f < 0 || f > 3 || !d.usos || (p && p.status !== 'rascunho')) return;
      add(1, 'ti-player-play', 'Demonstração de ' + d.nome + ' termina em ' + pl(f, 'dia', 'dias'), 'Entrou ' + pl(d.usos, 'vez', 'vezes') + '. Boa hora para mandar a proposta.', p ? 'Abrir proposta' : 'Ver', p ? 'propostaForm(' + p.id + ')' : "ir('demos')");
    });
    (a.propostas || []).forEach(function(p){
      var q = p.numero + ' · ' + brl(p.valores && p.valores.total), l = (a.leads || []).filter(function(x){ return x.id === p.lead_id; })[0];
      if (p.status === 'rascunho' && !(l && (l.status === 'novo' || l.status === 'descartado'))) add(1, 'ti-file-dollar', 'Proposta para enviar: ' + propNome(p), q, 'Abrir', 'propostaForm(' + p.id + ')');
      else if (p.status === 'enviada' && p.validade && ateDias(p.validade) < 0) add(1, 'ti-file-dollar', 'Proposta venceu: ' + propNome(p), q + ' · venceu em ' + dia(p.validade), 'Abrir', 'propostaForm(' + p.id + ')');
      else if (p.status === 'enviada' && dias(p.enviada_em || p.atualizada_em) >= 7) add(2, 'ti-file-dollar', 'Proposta sem resposta: ' + propNome(p), q + ' · enviada há ' + pl(dias(p.enviada_em || p.atualizada_em), 'dia', 'dias'), 'Retomar', 'propEnviar(' + p.id + ')');
      else if (p.status === 'aceita' && !p.rede_id) add(0, 'ti-file-dollar', 'Proposta aceita: ' + propNome(p), 'Falta criar o cliente e o contrato.', 'Criar cliente', 'propCliente(' + p.id + ')');
    });
    K.forEach(function(c){
      var r = porId(c.rede_id) || {};
      if (c.status === 'rascunho') add(1, 'ti-file-certificate', 'Contrato para revisar e enviar: ' + r.nome, c.numero + ' · ' + brl(c.total), 'Abrir', "ctAbrir('" + c.id + "')");
      else if (c.status === 'enviado' && dias(c.atualizado_em) >= 5) add(1, 'ti-file-certificate', 'Contrato sem assinatura: ' + r.nome, c.numero + ' · enviado há ' + pl(dias(c.atualizado_em), 'dia', 'dias'), 'Abrir', "ctAbrir('" + c.id + "')");
    });
    var velhos = [];
    R().forEach(function(r){
      var x = proximo(r), g = prog(r), m = mon(r);
      if (g && !g.atual) velhos.push(r);
      if (x && !(g && !g.atual && pendentesAuto(r).length === 1)) add(x.g || 1, 'ti-rocket', r.nome + ': ' + x.t.charAt(0).toLowerCase() + x.t.slice(1), '', x.b, x.f);
      if (Number(m.banco_mb) >= 400) add(0, 'ti-database', r.nome + ': banco com ' + String(m.banco_mb).replace('.', ',') + ' MB de 500 MB', 'Hora de arquivar ou passar para o plano pago.', 'Ver', "ir('cliente','" + r.slug + "')");
      if (r.status !== 'ativa') return;
      var par = ((m.painel || {}).hoteis || []).filter(function(h){ return dias(h.ultimo_acesso || r.criado_em) > 7; });
      if (par.length) add(2, 'ti-user-off', r.nome + ': ' + pl(par.length, 'hotel sem acesso', 'hotéis sem acesso') + ' há mais de 7 dias', par.map(function(h){ return h.nome; }).join(', '), 'Ver', "ir('cliente','" + r.slug + "')");
    });
    if (velhos.length) add(1, 'ti-cloud-upload', 'Programas com versão nova para ' + pl(velhos.length, 'cliente', 'clientes'), velhos.map(function(r){ return r.nome; }).join(', '), 'Atualizar todos', 'fxProgramasTodos(this)');
    var tk = a.token || {};
    if (!tk.ok) add(0, 'ti-key', 'Falta o token do Supabase no cofre da central', 'Sem ele, a instalação automática não funciona.', 'Ver como', 'fxToken()');
    else if (tk.vence && ateDias(tk.vence) <= 45) add(ateDias(tk.vence) <= 10 ? 0 : 1, 'ti-key', 'Token do Supabase vence em ' + dia(tk.vence), 'Troque antes, para a instalação automática não parar.', 'Ver como', 'fxToken()');
    var A = cfg.athos || {}, fa = [['cnpj', 'CNPJ'], ['endereco', 'endereço'], ['cpf', 'CPF do representante'], ['pix', 'chave PIX']].filter(function(k){ return !A[k[0]]; });
    if (fa.length) add(2, 'ti-id', 'Dados da Athos incompletos para emitir contrato', 'Faltam ' + fa.map(function(k){ return k[1]; }).join(', ') + '.', 'Preencher', 'ctConfig()');
    if ((cfg.precos || {}).pousada_sugerida) add(2, 'ti-table', 'Confirme os preços de Pousada', 'Os valores atuais são uma sugestão.', 'Conferir', 'ctConfig()');
    R().forEach(function(r){ var c = CX(r.id); if (c && c.revogada && instalado(r)) add(2, 'ti-plug-off', r.nome + ': o cliente retirou a autorização do Supabase', 'O sistema segue no ar, mas as próximas atualizações precisam dela.', 'Ver', "ir('cliente','" + r.slug + "')"); });
    vgPend(add);
    return L.sort(function(x, y){ return x.g - y.g; });
  }
  window.pendencias = pendencias;

  VISTAS.geral = function(){
    var P = pendencias(), p = S.d.publico || {}, a = S.a, K = (a.contratos || {}).contratos || [];
    var soma = function(x, f){ return x.reduce(function(s, y){ return s + Number(f(y) || 0); }, 0); };
    var ld = (a.leads || []).filter(function(l){ return l.status === 'novo' || l.status === 'contatado'; }), dm = ((a.demos || {}).lista || []).filter(function(d){ return !d.bloqueado && new Date(d.expira_em) > Date.now(); });
    var pr = (a.propostas || []).filter(function(x){ return x.status === 'rascunho' || x.status === 'enviada'; }), ct = K.filter(function(c){ return c.status === 'rascunho' || c.status === 'enviado'; });
    var cl = R().filter(function(r){ return r.slug !== DEMO && r.status !== 'encerrada'; }), imp = cl.filter(proximo), uso = cl.filter(function(r){ return !proximo(r) && r.status === 'ativa'; });
    var f = function(v, q, t, s){ return '<a class="funil" href="#' + v + '"><b>' + n(q) + '</b><span>' + t + '</span><small>' + s + '</small></a>'; };
    var serie = (S.d.serie || []).slice(-30), max = Math.max.apply(null, serie.map(function(x){ return x.concluidos_total || 0; }).concat([1]));
    return '<div class="topo"><div><h1>Hoje</h1><p>' + esc(new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })) + '</p></div><div class="acoes"><button class="btn" onclick="atualizarTodas(this)">' + ic('ti-refresh') + ' Atualizar leituras</button><button class="btn pri" onclick="clienteNovo()">' + ic('ti-plus') + ' Cliente novo</button></div></div>' +
      '<section class="painel"><h2>O que fazer agora</h2>' + (P.length ? P.map(function(x){ return '<div class="pend g' + x.g + '">' + ic(x.i) + '<div><b>' + esc(x.t) + '</b>' + (x.s ? '<div class="mut">' + esc(x.s) + '</div>' : '') + '</div><button class="btn sm" onclick="' + esc(x.f) + '">' + esc(x.b) + '</button></div>'; }).join('') : '<div class="vazio">Nada pendente.</div>') + '</section>' +
      '<section class="painel"><h2>Do contato ao uso</h2><div class="funis">' + f('leads', ld.length, 'Contatos', 'em conversa') + f('demos', dm.length, 'Demonstrações', 'com código ativo') + f('propostas', pr.length, 'Propostas', brl(soma(pr, function(x){ return x.valores && x.valores.total; }))) + f('contratos', ct.length, 'Contratos', brl(soma(ct, function(c){ return c.total; })) + ' a assinar') + f('clientes', imp.length, 'Implantação', 'com passo pendente') + f('clientes', uso.length, 'Em uso', 'clientes ativos') + '</div></section>' +
      '<div class="kpis">' + kpi('Hotéis', n(p.hoteis), pl(p.redes, 'rede', 'redes')) + kpi('Apartamentos', n(p.aptos)) + kpi('Usuários', n(p.usuarios)) + kpi('Concluídos no mês', n(p.concluidos_mes), n(p.concluidos_total) + ' no total') + kpi('Tempo médio', horas(p.tempo_medio_h), 'para concluir, no mês') + '</div>' +
      '<section class="painel"><h2>Chamados concluídos</h2>' + (serie.length ? '<div class="graf" role="img" aria-label="Chamados concluídos acumulados por dia">' + serie.map(function(x){ return '<span style="height:' + Math.max(2, (x.concluidos_total || 0) * 100 / max) + '%" title="' + esc(dia(x.dia) + ': ' + n(x.concluidos_total)) + '"></span>'; }).join('') + '</div><div class="sync" style="margin-top:8px">Total acumulado, um ponto por dia. Números lidos em ' + dt(p.atualizado_em) + '.</div>' : '<div class="vazio">O gráfico aparece depois da primeira leitura.</div>') + '</section>';
  };

  /* ---------- clientes ---------- */
  VISTAS.clientes = function(){
    var L = R().slice().sort(function(a, b){ return (a.status === 'encerrada') - (b.status === 'encerrada') || a.nome.localeCompare(b.nome); });
    return '<div class="topo"><div><h1>Clientes</h1><p>Cada cliente tem o próprio banco. Abra para ver implantação, hotéis, contrato e acesso num lugar só.</p></div><button class="btn pri" onclick="clienteNovo()">' + ic('ti-plus') + ' Cliente novo</button></div>' +
      '<div class="redes">' + L.map(function(r){
        var hs = vivos(r), P = passos(r), f = P.filter(function(p){ return p.ok; }).length, x = proximo(r), s = function(k){ return hs.reduce(function(t, h){ return t + (h[k] || 0); }, 0); };
        return '<a class="rede" href="#cliente/' + esc(r.slug) + '"><div class="cab"><div><h3>' + esc(r.nome) + '</h3><div class="sub">' + esc([produto(r), r.cidade].filter(Boolean).join(' · ')) + '</div></div>' + pillStatus(r.status) + '</div>' +
          '<div class="nums"><div><b>' + hs.length + '</b><small>' + (hs.length === 1 ? 'hotel' : 'hotéis') + '</small></div><div><b>' + n(s('aptos')) + '</b><small>aptos</small></div><div><b>' + n(s('abertos')) + '</b><small>em aberto</small></div><div><b>' + n(s('concluidos_mes')) + '</b><small>concl. mês</small></div></div>' +
          (r.status === 'encerrada' ? '<span class="sync">Encerrado em ' + dia(r.encerrada_em) + '</span>' : proprio(r) ? syncInfo(r) : x ? '<div><div class="prog"><i style="width:' + Math.round(f / P.length * 100) + '%"></i></div><span class="sync">' + esc(x.t) + '</span></div>' : syncInfo(r)) + '</a>';
      }).join('') + '</div>' + (L.length ? '' : '<div class="painel"><div class="vazio">Nenhum cliente ainda.</div></div>');
  };
  function syncInfo(r){
    var u = r.ultima_sync, c = '#1FCB86', t = 'Dados lidos em ' + dt(r.ultima_leitura);
    if (!instalado(r)) { c = '#7C8799'; t = 'Ainda sem leitura do banco'; }
    else if (u && u.ok === false && new Date(u.em) > new Date(r.ultima_leitura)) { c = '#9B1C1C'; t = 'Última leitura falhou em ' + dt(u.em); }
    return '<span class="sync"><span class="dot" style="background:' + c + '"></span>' + t + '</span>';
  }
  window.pillStatus = function(s){ var m = { ativa: ['ok', 'Ativo'], teste: ['teste', 'Em teste'], suspensa: ['warn', 'Suspenso'], encerrada: ['off', 'Encerrado'] }[s] || ['off', s]; return '<span class="pill ' + m[0] + '">' + esc(m[1]) + '</span>'; };

  VISTAS.cliente = function(slug){
    var r = R().filter(function(x){ return x.slug === slug; })[0];
    if (!r) return '<div class="topo"><h1>Cliente não encontrado</h1></div><section class="painel"><a href="#clientes">Ver todos os clientes</a></section>';
    var i = idx(r.id), own = proprio(r), prot = (S.a.protegidas || {})[r.id], fim = r.status === 'encerrada', P = passos(r), x = proximo(r), m = mon(r), c = cod(r), hs = vivos(r), lix = (r.hoteis || []).filter(function(h){ return h.lixeira; });
    var end = own ? r.sistema_url : SITE + r.slug + '/', pn = {}, N = {}; ((m.painel || {}).hoteis || []).forEach(function(h){ pn[h.slug] = h; }); (c.numeros || []).forEach(function(k){ N[k.hotel || ''] = k.numero; });
    var K = docs(r), pp = (S.a.propostas || []).filter(function(p){ return p.rede_id === r.id; })[0];
    setTimeout(function(){ atividade(r.id, 'cl-ev', 12); }, 0);
    var b = function(f, i2, t, k){ return '<button class="btn sm' + (k ? ' ' + k : '') + '" onclick="' + f + '">' + ic(i2) + ' ' + t + '</button>'; };
    return '<div class="topo"><div><a class="volta" href="#clientes">' + ic('ti-arrow-left') + ' Clientes</a><h1>' + esc(r.nome) + '</h1><p>' + pillStatus(r.status) + ' ' + esc([produto(r), r.cidade, r.contato_nome, r.contato_fone].filter(Boolean).join(' · ')) + '</p></div><div class="acoes">' +
      (r.conectada && instalado(r) && !fim ? '<button class="btn" onclick="monSuporte(\'' + r.id + '\')">' + ic('ti-lifebuoy') + ' Entrar como suporte</button>' : '') + (x ? '<button class="btn pri" onclick="' + esc(x.f) + '">' + esc(x.b) + '</button>' : '') + '</div></div>' +

      (fim ? '<section class="painel"><h2>Cliente encerrado</h2><p class="mut">' + esc(r.encerrada_motivo || '') + ' Os códigos não abrem mais o sistema e a central não tem mais acesso ao banco. Os dados continuam no Supabase do cliente.</p><div class="acoes">' + b('impDesinstalar(' + i + ')', 'ti-database-off', 'Desinstalador') + b('impExcluir(' + i + ')', 'ti-trash', 'Excluir da lista', 'del') + '</div></section>' :
      own ? '<section class="painel"><h2>Sistema próprio</h2><p class="mut">Este cliente ainda usa o sistema publicado fora da Prumo. A central só lê os números e monitora; a migração é feita à parte.</p></section>' :
      '<section class="painel"><div class="cabp"><h2>Implantação</h2><span class="mut">' + P.filter(function(p){ return p.ok; }).length + ' de ' + P.length + '</span></div><ol class="passos">' + P.map(function(p){ return '<li class="' + (p.ok ? 'ok' : '') + '">' + ic(p.ok ? 'ti-circle-check' : 'ti-circle-dashed') + '<span>' + esc(p.t) + '</span></li>'; }).join('') + '</ol>' + (x && x.t ? '<p class="mut" style="margin:12px 0 0">' + esc(x.t) + '.</p>' : '') + '</section>') +

      (fim ? '' : '<section class="painel"><div class="cabp"><h2>' + (r.produto === 'hotel' ? 'Hotel' : 'Hotéis') + '</h2><div class="acoes">' + (c.publicada ? b('impKit(' + i + ')', 'ti-qrcode', 'Kit de entrega') : '') + (instalado(r) && r.produto !== 'hotel' ? b('fxHotel(' + i + ',-1)', 'ti-building-plus', 'Adicionar hotel') : '') + '</div></div>' +
      '<p class="mut"><a href="' + esc(end) + '" target="_blank" rel="noopener">' + esc(String(end).replace('https://', '')) + '</a>' + (N[''] ? ' · código da gerência no app <b>' + esc(N['']) + '</b>' : '') + '</p>' +
      (hs.length ? '<div class="tbl-wrap"><table><thead><tr><th>Hotel</th><th>Código</th><th class="n">Aptos / contrato</th><th class="n">Usuários</th><th class="n">Abertos</th><th>Último acesso</th><th></th></tr></thead><tbody>' + hs.map(function(h){
        var q = pn[h.slug] || {}, ct = (S.a.aptos || {})[r.id + '/' + h.slug], ac = ct && h.aptos > ct, k = r.hoteis.indexOf(h);
        return '<tr><td><b>' + esc(h.nome) + '</b><div class="sync">' + (own ? esc(h.slug) : '<a href="' + esc(r.produto === 'hotel' ? end : end + h.slug + '/') + '" target="_blank" rel="noopener">' + esc(h.slug) + '/</a>') + '</div></td><td>' + esc(N[h.slug] || '—') + '</td><td class="n">' + (ac ? '<b class="urg">' : '') + n(h.aptos) + ' / ' + (ct ? n(ct) : '—') + (ac ? '</b>' : '') + '</td><td class="n">' + n(h.usuarios) + '</td><td class="n">' + n(h.abertos) + '</td><td>' + (q.ultimo_acesso ? dt(q.ultimo_acesso) : '—') + '</td>' +
          '<td class="bts"><button class="btn sm" onclick="fxHotel(' + i + ',' + k + ')">Editar</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="vazio">' + (faltaCriar(r).length ? 'No cadastro, aguardando a instalação: ' + esc(faltaCriar(r).map(function(h){ return h.nome + ' (' + h.aptos + ' aptos)'; }).join(', ')) + '.' : 'Nenhum hotel ainda.') + '</div>') +
      (hs.length && faltaCriar(r).length ? '<div class="aviso info">' + ic('ti-building-plus') + '<div>No contrato, mas ainda não criados: <b>' + esc(faltaCriar(r).map(function(h){ return h.nome; }).join(', ')) + '</b>.</div></div>' : '') +
      (lix.length ? '<p class="mut">' + pl(lix.length, 'hotel na lixeira', 'hotéis na lixeira') + '. <button class="lk" onclick="hoteis(' + i + ')">Ver</button></p>' : '') + '</section>') +

      '<section class="painel"><div class="cabp"><h2>Contrato e pagamentos</h2><div class="acoes">' + (fim ? '' : b("fxDoc('" + r.id + "')", 'ti-file-plus', K.length ? 'Novo aditivo' : 'Fazer contrato')) + '</div></div>' + (pp ? '<p class="mut">Veio da proposta <button class="lk" onclick="propostaForm(' + pp.id + ')">' + esc(pp.numero) + '</button>, ' + brl(pp.valores && pp.valores.total) + '.</p>' : '') +
      (K.length ? ctTabela(K) : '<div class="vazio">Nenhum documento.</div>') + '</section>' +

      (fim ? '' : '<section class="painel"><div class="cabp"><h2>Banco e acesso</h2><div class="acoes">' + vgPill(r.id) + monPill(m) + '</div></div><p class="mut">' + [r.supabase_url ? 'Projeto ' + esc(refDe(r.supabase_url)) : 'Sem banco ligado', m.banco_mb != null ? String(m.banco_mb).replace('.', ',') + ' MB de 500 MB' : '', m.coletado_em ? 'lido em ' + dt(m.coletado_em) : '', prog(r) ? (prog(r).atual ? 'programas em dia' : '<b>programas com versão nova</b>') : ''].filter(Boolean).join(' · ') + '</p><div class="acoes">' +
      (instalado(r) ? b('atualizarRede(' + i + ',this)', 'ti-refresh', 'Ler agora') : '') + (instalado(r) && !own ? b('impProgramas(' + i + ',this)', 'ti-cloud-upload', 'Publicar programas') : '') + b("ir('monitor')", 'ti-shield-check', 'Monitoramento') + b('redeForm(' + i + ')', 'ti-pencil', 'Editar cadastro') +
      (own ? b('conectorInfo(' + i + ')', 'ti-plug', 'Conector') : '') + (prot ? '' : (r.status === 'suspensa' ? b("fxSituacao('" + r.id + "','ativa')", 'ti-player-play', 'Reativar acesso') : b("fxSituacao('" + r.id + "','suspensa')", 'ti-player-pause', 'Suspender acesso')) + b('impEncerrar(' + i + ')', 'ti-door-exit', 'Encerrar cliente', 'del')) + '</div>' + cxPainel(r) + '</section>') +

      '<section class="painel"><h2>Atividade</h2><div id="cl-ev"><div class="vazio">Carregando...</div></div></section>';
  };
  window.fxHotel = function(i, k){ HR = i; hotelForm(k); };
  window.fxDoc = function(id){ var K = docs(porId(id)).filter(function(c){ return c.tipo.indexOf('contrato') === 0 && c.status !== 'cancelado'; }); if (K.length) ctForm(null, { rede_id: id, tipo: 'aditivo_inclusao', pai: K[0].id }); else fxContrato(id); };
  window.fxSituacao = function(id, st){
    var r = porId(id), su = st === 'suspensa';
    modal((su ? 'Suspender acesso · ' : 'Reativar acesso · ') + r.nome, '<div class="aviso' + (su ? '' : ' info') + '">' + ic(su ? 'ti-player-pause' : 'ti-player-play') + '<div>' + (su ? 'Ninguém do cliente abre o sistema enquanto estiver suspenso, no computador e no app. Nenhum dado é apagado e dá para reativar na hora.' : 'O sistema volta a abrir em até 1 minuto, com todos os dados.') + '</div></div>' +
      campo('si-m', su ? 'Motivo' : 'Motivo (opcional)', '') + '<div id="si-msg"></div><div class="barra-acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn ' + (su ? 'del' : 'pri') + '" id="si-ok">' + (su ? 'Suspender' : 'Reativar') + '</button></div>');
    $('si-ok').onclick = async function(){ this.disabled = true; try { await rpc('prumo_rede_status', { p_token: S.tk, p_rede: id, p_status: st, p_motivo: $('si-m').value }); fecharModal(); await recarregar(); toast(su ? 'Acesso suspenso.' : 'Acesso reativado.'); } catch (e) { $('si-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; this.disabled = false; } };
  };

  /* ---------- cliente novo: link do Supabase e o resto sozinho ---------- */
  var NC = null;
  // link que o cliente abre para autorizar o proprio Supabase; a central instala sozinha
  var CX = function(id){ return (S.a.conexoes || {})[id]; }, cxLink = function(c){ return 'https://prumosistema.github.io/prumo/conectar/#' + c; };
  var cxTxt = function(r, c){ return 'Olá! Este é o link para instalar o Prumo' + (r ? ' (' + r.nome + ')' : '') + ':\n' + cxLink(c) + '\n\nVocê cria uma conta gratuita no Supabase, que guarda os dados no nome de vocês, clica em Conectar e autoriza. O resto é automático e leva uns 5 minutos. No fim, você mesmo cria a senha do administrador.\n\nO link vale por 15 dias. Abra no computador, com quem vai ser o responsável pela conta.'; };
  var CXS = { aguardando: ['Esperando o cliente conectar', 'teste'], vencida: ['Link vencido', 'bad'], senhas: ['Falta o cliente criar as senhas', 'teste'], pronto: ['Cliente conectado', 'ok'], erro: ['A instalação parou', 'bad'] };
  function cxPill(c){ var s = CXS[c.status] || ['Instalando', 'warn']; return '<span class="pill ' + s[1] + '">' + s[0] + '</span>'; }
  window.cxGerar = async function(id){
    try { var x = await rpc('prumo_conexao_criar', { p_token: S.tk, p_rede: id }); await recarregar(); var r = porId(id);
      modal('Link do cliente · ' + r.nome, '<p class="mut">Mande este link para quem vai ser o responsável pela conta. Ele autoriza e cria a senha; a central faz o resto e te avisa quando estiver no ar.</p><div class="caixa" style="word-break:break-all"><code>' + esc(cxLink(x.codigo)) + '</code></div><div class="barra-acoes"><button class="btn" id="cx-l">' + ic('ti-link') + ' Copiar só o link</button><button class="btn" id="cx-e">' + ic('ti-mail') + ' Abrir e-mail</button><button class="btn pri" id="cx-m">' + ic('ti-copy') + ' Copiar mensagem</button></div>');
      $('cx-l').onclick = function(){ copiar(cxLink(x.codigo), 'Link copiado.'); }; $('cx-m').onclick = function(){ copiar(cxTxt(r, x.codigo), 'Mensagem copiada.'); };
      $('cx-e').onclick = function(){ location.href = 'mailto:' + encodeURIComponent(r.contato_email || '') + '?subject=' + encodeURIComponent('Instalação do Prumo') + '&body=' + encodeURIComponent(cxTxt(r, x.codigo)); };
    } catch (e) { toast(msgErro(e)); } };
  window.cxCancelar = function(id){ modal('Cancelar o link', '<p class="mut">O link deixa de funcionar e a autorização guardada é apagada. O que já foi criado na conta do cliente continua lá.</p><div class="barra-acoes"><button class="btn" onclick="fecharModal()">Voltar</button><button class="btn del" id="cx-x">Cancelar o link</button></div>');
    $('cx-x').onclick = async function(){ try { await rpc('prumo_conexao_cancelar', { p_token: S.tk, p_rede: id }); fecharModal(); await recarregar(); toast('Link cancelado.'); } catch (e) { toast(msgErro(e)); } }; };
  window.cxPainel = function(r){ var c = CX(r.id); if (!c || (instalado(r) && !c.revogada)) return '';
    return '<div class="caixa" style="margin-top:12px"><div class="cabp" style="margin:0"><b>Link do cliente</b>' + cxPill(c) + '</div><div class="mut">' + (c.status === 'pronto' ? 'O cliente retirou a autorização. O sistema segue no ar, mas as próximas atualizações precisam dela.' : esc(c.status === 'aguardando' ? (c.aberto ? 'Aberto em ' + dt(c.aberto) + ', ainda não conectou.' : 'Ainda não foi aberto.') + ' Vale até ' + dia(c.expira) + '.' : c.detalhe || '') + (c.org ? ' Conta: ' + esc(c.org) + '.' : '')) + '</div><div class="acoes" style="margin-top:8px"><button class="btn sm" onclick="cxGerar(\'' + r.id + '\')">' + (c.status === 'vencida' ? 'Gerar outro link' : 'Ver o link') + '</button>' + (c.status === 'pronto' ? '' : '<button class="btn sm del" onclick="cxCancelar(\'' + r.id + '\')">Cancelar</button>') + '</div></div>'; };
  function chaveErro(k, ref){
    if (!k) return '';
    if (/^(sb_secret_|sbp_)/.test(k)) return 'Essa é uma chave secreta. Use a pública (anon ou publishable) e troque essa no Supabase se ela foi enviada por mensagem.';
    if (/^sb_publishable_/.test(k)) return '';
    try { var j = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (j.role !== 'anon') return 'Essa é uma chave secreta (' + j.role + '). Use a pública (anon).'; if (ref && j.ref && j.ref !== ref) return 'Essa chave é de outro projeto.'; return ''; }
    catch (e) { return 'Não reconheci essa chave. Copie de novo.'; }
  }
  window.clienteNovo = function(pre){
    pre = pre || {}; NC = { lista: null, erro: '', tipo: 'controle', hoteis: [{ nome: '', aptos: '' }], mexido: false, alvo: pre.rede ? 'r:' + pre.rede : pre.proposta ? 'p:' + pre.proposta : '' };
    var sem = R().filter(function(r){ return !proprio(r) && r.status !== 'encerrada' && r.slug !== DEMO && !instalado(r); }), pr = (S.a.propostas || []).filter(function(p){ return !p.rede_id && p.status !== 'recusada'; });
    var r0 = pre.rede && porId(pre.rede);
    modal(r0 ? 'Colocar no ar · ' + r0.nome : 'Cliente novo', '<form class="form" id="f-nc">' +
      (r0 ? '' : '<div class="campo full"><label for="nc-de">Cliente</label><select id="nc-de"><option value="">Preencher agora</option>' + (sem.length ? '<optgroup label="Já cadastrado, sem banco">' + sem.map(function(r){ return '<option value="r:' + r.id + '">' + esc(r.nome) + '</option>'; }).join('') + '</optgroup>' : '') + (pr.length ? '<optgroup label="Da proposta">' + pr.map(function(p){ return '<option value="p:' + p.id + '">' + esc(propNome(p) + ' · ' + p.numero) + '</option>'; }).join('') + '</optgroup>' : '') + '</select></div>') +
      '<div class="full" id="nc-dados"></div><div class="campo full"><label for="nc-via">Banco de dados</label><select id="nc-via"><option value="link">O cliente conecta por um link (recomendado)</option><option value="ref">Já tenho o link do projeto no Supabase</option></select><div class="mut" id="nc-vt" style="margin-top:6px"></div></div>' +
      '<div class="full form" id="nc-ref" hidden>' + campo('nc-link', 'Link do projeto no Supabase', r0 ? r0.supabase_url : '', 'text', { full: true, attrs: 'autocomplete="off"', dica: 'O endereço do projeto ou o link do painel. Os dois servem.' }) + '<div class="full" id="nc-proj"></div>' +
      campo('nc-key', 'Chave pública (API)', '', 'text', { full: true, attrs: 'autocomplete="off"', dica: 'Pode ficar vazia: se a Prumo já tem acesso ao projeto, a central lê sozinha.' }) + '<div class="full" id="nc-kmsg"></div></div><div class="full" id="nc-msg"></div>' +
      '<div class="full barra-acoes">' + (r0 ? '' : '<button type="submit" class="btn" data-so="1">Só cadastrar</button>') + '<button class="btn pri" type="submit" id="nc-ok"></button></div></form>');
    $('nc-via').onchange = via; via();
    if ($('nc-de')) { $('nc-de').value = NC.alvo; $('nc-de').onchange = function(){ NC.alvo = this.value; alvo(); }; }
    $('nc-link').oninput = function(){ projeto(); chave(); }; $('nc-key').oninput = chave;
    $('f-nc').addEventListener('submit', enviar);
    alvo();
  };
  function via(){ var l = $('nc-via').value === 'link'; $('nc-ref').hidden = l; $('nc-vt').textContent = l ? 'Ele cria a conta gratuita, autoriza e define a senha. A central cria o banco e instala sozinha.' : 'Use quando o projeto já existe e a Prumo é membro dele.'; $('nc-ok').innerHTML = l ? ic('ti-link') + ' Gerar o link' : ic('ti-rocket') + ' Colocar no ar'; if (!l && NC.lista === null && !NC.busca) { NC.busca = true; buscar(); } }
  function chave(){ var e = chaveErro($('nc-key').value.trim(), refDe($('nc-link').value)); $('nc-kmsg').innerHTML = e ? '<div class="erro">' + esc(e) + '</div>' : ''; return e; }
  async function buscar(){
    NC.lista = null; NC.erro = ''; projeto();
    try {
      if (!(S.a.token || {}).ok) throw new Error('falta o token');
      var ped = await rpc('prumo_auto_projetos_pedir', { p_token: S.tk }), x = null;
      for (var k = 0; k < 12; k++) { await espera(1200); x = await rpc('prumo_auto_projetos', { p_token: S.tk, p_pedido: ped.pedido }); if (x.ok || x.erro !== 'aguardando') break; }
      if (!x || !x.ok) throw new Error('O Supabase não respondeu (' + (x && x.erro) + ').');
      NC.lista = x.projetos || [];
    } catch (e) { NC.lista = []; NC.erro = String(e.message || e); }
    if ($('nc-proj')) projeto();
  }
  function achado(){ var ref = refDe($('nc-link').value); return (NC.lista || []).filter(function(p){ return p.ref === ref; })[0]; }
  function projeto(){
    var el = $('nc-proj'), ref = refDe($('nc-link').value), p = achado(), h = '', dono = NC.alvo.indexOf('r:') === 0 ? (porId(NC.alvo.slice(2)) || {}).nome : null;
    if (NC.lista === null) h = '<div class="mut">Conferindo os projetos que a Prumo enxerga...</div>';
    else if (/falta o token/.test(NC.erro)) h = fxTokenTxt();
    else if (NC.erro) h = '<div class="erro">' + esc(NC.erro) + '</div>';
    else if (!ref) {
      var L = NC.lista.filter(function(x){ return !x.central && !x.rede; });
      h = L.length ? '<div class="mut" style="margin-bottom:6px">Projetos novos em que a Prumo é membro:</div>' + L.map(function(x){ return '<button type="button" class="btn sm" data-ref="' + esc(x.ref) + '">' + esc(x.nome) + '</button>'; }).join(' ') : '<div class="mut">A Prumo não é membro de nenhum projeto novo. <button type="button" class="lk" data-cv="1">Mandar o link para o cliente</button></div>';
    }
    else if (ref === CENTRAL || (p && p.central)) h = '<div class="erro">Esse é o banco da própria central Prumo.</div>';
    else if (p && p.rede && p.rede !== dono) h = '<div class="erro">Esse projeto já é o banco de ' + esc(p.rede) + '.</div>';
    else if (p) {
      var av = (p.regiao && p.regiao !== 'sa-east-1' ? 'A região é ' + p.regiao + ', não São Paulo: o sistema fica mais lento. ' : '') + (p.situacao && p.situacao !== 'ACTIVE_HEALTHY' ? 'O projeto ainda não está pronto (' + p.situacao + ').' : '');
      h = '<div class="okmsg" style="margin:0">Acesso confirmado: <b>' + esc(p.nome) + '</b>.</div>' + (av ? '<div class="aviso" style="margin:8px 0 0">' + ic('ti-alert-triangle') + '<div>' + esc(av) + '</div></div>' : '');
    }
    else h = '<div class="aviso" style="margin:0">' + ic('ti-user-x') + '<div>A Prumo não tem acesso a esse projeto.<br><button type="button" class="lk" data-cv="1">Mandar o link para o cliente</button> · <button type="button" class="lk" data-de="1">Conferir de novo</button></div></div>';
    el.innerHTML = h;
    el.onclick = function(e){ var b = e.target.closest('button'); if (!b) return; if (b.dataset.ref) { $('nc-link').value = 'https://' + b.dataset.ref + '.supabase.co'; projeto(); } else if (b.dataset.cv) { $('nc-via').value = 'link'; via(); } else if (b.dataset.de) buscar(); };
  }
  function alvo(){
    var a = NC.alvo, el = $('nc-dados');
    if (a.indexOf('r:') === 0) { var r = porId(a.slice(2)), F = faltaCriar(r); el.innerHTML = '<div class="caixa"><b>' + esc(r.nome) + '</b><div class="mut">' + esc(SITE.replace('https://', '') + r.slug + '/') + '</div><div class="mut">' + (F.length ? 'Será criado: ' + esc(F.map(function(h){ return h.nome + ' (' + h.aptos + ' aptos)'; }).join(', ')) : 'Nenhum hotel no cadastro. Inclua em Editar cadastro antes.') + '</div>' + (docs(r).some(function(d){ return d.status === 'assinado'; }) ? '' : '<div class="urg">Sem contrato assinado.</div>') + '</div>'; projeto(); return; }
    var p = a.indexOf('p:') === 0 ? fxProp(+a.slice(2)) : null;
    if (p) { NC.tipo = p.modalidade || 'controle'; NC.hoteis = (p.hoteis || []).map(function(h){ return { nome: h.nome, aptos: h.aptos }; }); NC.nome = propNome(p); } else NC.nome = NC.nome || '';
    dados();
  }
  function dados(){
    var rede = NC.tipo === 'controle', el = $('nc-dados');
    el.innerHTML = '<div class="form"><div class="campo"><label for="nc-tipo">Tipo</label><select id="nc-tipo"><option value="controle">Rede com vários hotéis</option><option value="hotel">Hotel independente</option><option value="pousada">Pousada</option></select></div>' +
      campo('nc-nome', rede ? 'Nome da rede' : NC.tipo === 'pousada' ? 'Nome da pousada' : 'Nome do hotel', NC.nome) + '<div class="full mut" id="nc-end"></div><div class="full" id="nc-hs"><div class="rotc">' + (rede ? 'Hotéis e apartamentos' : 'Apartamentos') + '</div>' + NC.hoteis.map(function(h, k){ return '<div class="lin">' + (rede ? '<input data-k="' + k + '" data-c="nome" placeholder="Nome do hotel" aria-label="Nome do hotel ' + (k + 1) + '" value="' + esc(h.nome) + '" style="flex:3">' : '') + '<input data-k="' + k + '" data-c="aptos" type="number" min="1" placeholder="aptos" aria-label="Apartamentos" value="' + esc(h.aptos) + '" style="' + (rede ? 'width:130px' : 'flex:1') + '">' + (rede && NC.hoteis.length > 1 ? '<button type="button" class="btn sm del" data-x="' + k + '" aria-label="Tirar hotel ' + (k + 1) + '">' + ic('ti-x') + '</button>' : '') + '</div>'; }).join('') + (rede ? '<button type="button" class="btn sm" data-x="+">' + ic('ti-plus') + ' Hotel</button>' : '') + '</div></div>';
    $('nc-tipo').value = NC.tipo;
    $('nc-tipo').onchange = function(){ NC.tipo = this.value; if (NC.tipo !== 'controle') NC.hoteis = NC.hoteis.slice(0, 1); dados(); };
    var fim = function(){ $('nc-end').textContent = NC.nome ? 'Endereço: ' + SITE.replace('https://', '') + slugDe(NC.nome) + '/' : ''; };
    $('nc-nome').oninput = function(){ NC.nome = this.value; fim(); }; fim();
    $('nc-hs').oninput = function(e){ var k = +e.target.dataset.k; if (!isNaN(k)) NC.hoteis[k][e.target.dataset.c] = e.target.value; };
    $('nc-hs').onclick = function(e){ var b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === '+') NC.hoteis.push({ nome: '', aptos: '' }); else NC.hoteis.splice(+b.dataset.x, 1); dados(); };
  }
  async function enviar(ev){
    ev.preventDefault(); var so = ev.submitter && ev.submitter.dataset.so, m = $('nc-msg'), link = $('nc-via').value === 'link', ref = link ? null : refDe($('nc-link').value), key = link ? '' : $('nc-key').value.trim(), p = link ? null : achado(), a = NC.alvo, id = null;
    function erro(t){ m.innerHTML = '<div class="erro">' + esc(t) + '</div>'; }
    if (!so && !link) { if (!ref) return erro('Cole o link do projeto do Supabase.'); if (!p) return erro('A Prumo não tem acesso a esse projeto. Escolha mandar o link para o cliente.'); if (p.central) return erro('Esse é o banco da própria central.'); }
    if (!link && chave()) return erro('Confira a chave.');
    var bts = ev.target.querySelectorAll('.barra-acoes .btn'); bts.forEach(function(b){ b.disabled = true; }); m.innerHTML = '<div class="mut">Cadastrando...</div>';
    try {
      if (a.indexOf('r:') === 0) id = a.slice(2);
      else {
        var nome = String(NC.nome || '').trim(), slug = slugDe(nome), rede = NC.tipo === 'controle';
        if (nome.length < 4) throw new Error('Informe o nome, com pelo menos 4 letras.');
        if (R().some(function(r){ return r.slug === slug; })) throw new Error('Já existe um cliente com o endereço ' + slug + '. Use outro nome.');
        var H = rede ? NC.hoteis.filter(function(h){ return String(h.nome).trim() || h.aptos; }).map(function(h){ return { nome: String(h.nome).trim(), slug: slugDe(h.nome), aptos: String(h.aptos) }; }) : [{ nome: nome, slug: slug, aptos: String(NC.hoteis[0].aptos) }];
        if (!H.length || H.some(function(h){ return h.nome.length < 4 || !(+h.aptos >= 1); })) throw new Error('Informe o nome (4 letras ou mais) e os apartamentos de cada hotel.');
        if (a.indexOf('p:') === 0) id = (await rpc('prumo_proposta_cliente', { p_token: S.tk, p_id: +a.slice(2), d: { nome: nome, slug: slug, hoteis: H } })).rede;
        else {
          id = (await rpc('prumo_rede_salvar', { p_token: S.tk, d: { nome: nome, slug: slug, status: 'teste', plano: 'licenca', limite_hoteis: String(H.length), supabase_url: ref && key ? 'https://' + ref + '.supabase.co' : '', anon_key: ref ? key : '' } })).id;
          await rpc('prumo_rede_extra_salvar', { p_token: S.tk, p_rede: id, d: { produto: rede ? 'controle' : 'hotel', nome_curto: '', prefixo_hoteis: '', drive_url: '', hoteis_plano: H } });
          if (!rede) await rpc('prumo_rede_categoria', { p_token: S.tk, p_rede: id, p_categoria: NC.tipo });
        }
        NC.alvo = 'r:' + id; // se algo falhar depois daqui, nao cadastra de novo
      }
      await carregar();
      if (so) { fecharModal(); ir('cliente', porId(id).slug); toast('Cliente cadastrado.'); } else if (link) { ir('cliente', porId(id).slug); await cxGerar(id); } else { ir('cliente', porId(id).slug); rodar(id, ref); }
    } catch (e) { erro(msgErro(e)); bts.forEach(function(b){ b.disabled = false; }); }
  }

  window.fxAr = function(id){
    var r = porId(id), au = (S.a.auto || {})[id];
    if (!instalado(r) && !(au && au.status === 'andando' && Date.now() - new Date(au.em) < 6e5)) return CX(id) && CX(id).status !== 'vencida' ? cxGerar(id) : clienteNovo({ rede: id });
    modal('Concluir implantação · ' + r.nome, '<p class="mut">A central vai fazer agora, sozinha:</p><ul>' + pendentesAuto(r).map(function(p){ return '<li>' + esc(p.t) + '</li>'; }).join('') + '</ul><div class="barra-acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ar-ok">' + ic('ti-rocket') + ' Concluir</button></div>');
    $('ar-ok').onclick = function(){ rodar(id, null); };
  };

  var ET = [['chaves', 'Ler as chaves do projeto'], ['checar', 'Conferir que o projeto está vazio'], ['instalar', 'Instalar o sistema no banco'], ['conferir', 'Ligar o banco à central'], ['programas', 'Publicar os programas de arquivos e backup'], ['hoteis', 'Criar os hotéis'], ['app', 'Gerar o endereço e os códigos'], ['monitor', 'Ligar o monitoramento']];
  function senhaNova(){ var A = 'abcdefghjkmnpqrstuvwxyz23456789', v = new Uint32Array(10), s = ''; crypto.getRandomValues(v); for (var k = 0; k < 10; k++) s += A[v[k] % A.length] + (k === 4 ? '-' : ''); return s; }
  async function rodar(id, ref){
    var e = {}, avisos = [], novos = [], erro = '', r = porId(id);
    function tela(det){ return '<ol class="passos col">' + ET.map(function(x){ var s = e[x[0]]; return '<li class="' + (s || '') + '">' + ic(s === 'ok' ? 'ti-circle-check' : s === 'agora' ? 'ti-loader-2 gira' : s === 'falhou' ? 'ti-circle-x' : 'ti-circle-dashed') + '<span>' + x[1] + '</span></li>'; }).join('') + '</ol>' + (det ? '<p class="mut">' + esc(det) + '</p>' : ''); }
    function marca(k, s, det){ e[k] = s; if ($('m-c')) $('m-c').innerHTML = tela(det || 'Não feche esta página. Leva de 1 a 2 minutos.'); }
    modal('Colocando no ar · ' + r.nome, ''); prende();
    try {
      if (!instalado(r)) {
        var au = (S.a.auto || {})[id], iid = au && au.status === 'andando' && Date.now() - new Date(au.em) < 6e5 ? au.id : (await rpc('prumo_auto_instalar', { p_token: S.tk, p_rede: id, p_ref: ref || refDe(r.supabase_url) })).id, st = { status: 'andando', etapa: 'chaves' };
        marca('chaves', 'agora');
        for (var k = 0; k < 200 && st.status === 'andando'; k++) {
          await espera(2000); st = await rpc('prumo_auto_avancar', { p_token: S.tk, p_id: iid });
          var q = ET.findIndex(function(x){ return x[0] === st.etapa; });
          ET.slice(0, 5).forEach(function(x, j){ if (j < q) e[x[0]] = 'ok'; }); marca(st.etapa, st.status === 'andando' ? 'agora' : st.status === 'erro' ? 'falhou' : 'ok', st.detalhe);
        }
        if (st.status !== 'pronto') throw new Error(st.detalhe || 'A instalação não terminou a tempo.');
        if (st.programas_ok !== true) { e.programas = 'falhou'; avisos.push(st.detalhe); }
      } else {
        ET.slice(0, 4).forEach(function(x){ e[x[0]] = 'ok'; });
        if (prog(r) && prog(r).atual) e.programas = 'ok';
        else { marca('programas', 'agora'); try { await progPedir('publicar', id); marca('programas', 'ok'); } catch (x) { marca('programas', 'falhou'); avisos.push('Programas: ' + msgErro(x)); } }
      }
      marca('hoteis', 'agora'); await atualizarRedeCore(idx(id)); r = porId(id);
      var F = faltaCriar(r);
      for (var h = 0; h < F.length; h++) {
        marca('hoteis', 'agora', 'Criando ' + F[h].nome + '...'); var s = senhaNova();
        try { await redeRpc(r, 'prumo_hotel_salvar', { h_slug: F[h].slug, h_nome: F[h].nome, h_ativo: true, h_novo: true, p_adm_senha: s }); novos.push({ slug: F[h].slug, nome: F[h].nome, senha: s }); await rpc('prumo_registrar', { p_token: S.tk, p_rede: id, p_acao: 'hotel_adicionado', p_det: { hotel: F[h].nome, slug: F[h].slug, origem: 'cadastro' } }); }
        catch (x) { if (!/ja existe|Já existe/.test(String(x.message) + msgErro(x))) throw new Error(F[h].nome + ': ' + msgErro(x)); }
      }
      if (F.length) { await atualizarRedeCore(idx(id)); r = porId(id); }
      if (!vivos(r).length) { e.hoteis = 'falhou'; throw new Error('Nenhum hotel no cadastro. Inclua em Editar cadastro e continue.'); }
      marca('hoteis', 'ok');
      if (!cod(r).publicada || semNumero(r).length) { marca('app', 'agora'); await rpc('prumo_rede_publicar', { p_token: S.tk, p_rede: id }); }
      marca('app', 'ok');
      if (!r.monitorar) { marca('monitor', 'agora'); await rpc('prumo_monitor_ligar', { p_token: S.tk, p_rede: id, p_ligar: true }); await rpc('prumo_monitor_agora', { p_token: S.tk }); await espera(7000); await rpc('prumo_monitor_coletar', { p_token: S.tk }); }
      marca('monitor', 'ok');
    } catch (x) { erro = msgErro(x); ET.forEach(function(y){ if (e[y[0]] === 'agora') e[y[0]] = 'falhou'; }); }
    try { await carregar(); } catch (x) {}
    S.trava = false; render(); final(id, erro, avisos, novos, erro ? tela('') : '');
  }
  function prende(){ S.trava = true; document.querySelector('.modal .x').hidden = true; } // janela que nao pode fechar no meio
  function final(id, erro, avisos, novos, passosTxt){
    var r = porId(id), i = idx(id), c = cod(r), N = {}; (c.numeros || []).forEach(function(k){ N[k.hotel || ''] = k.numero; });
    var url = function(s){ return SITE + r.slug + '/' + (r.produto === 'hotel' ? '' : s + '/'); };
    var txt = r.nome + '\n' + (N[''] ? 'Gerência da rede: ' + SITE + r.slug + '/ · código no app ' + N[''] + '\n' : '') + novos.map(function(h){ return '\n' + h.nome + '\n' + url(h.slug) + '\nCódigo no app: ' + (N[h.slug] || '-') + '\nUsuário: ADM\nSenha inicial: ' + h.senha; }).join('\n');
    modal((erro ? 'Parou no caminho · ' : 'No ar · ') + r.nome, (erro ? passosTxt + '<div class="erro">' + esc(erro) + '</div>' : '<div class="okmsg">' + esc(r.nome) + ' está no ar em <a href="' + SITE + esc(r.slug) + '/" target="_blank" rel="noopener">athosadm.com.br/prumo/' + esc(r.slug) + '/</a>.</div>') +
      avisos.map(function(a){ return '<div class="aviso">' + ic('ti-alert-triangle') + '<div>' + esc(a) + '</div></div>'; }).join('') +
      (novos.length ? '<div class="aviso">' + ic('ti-key') + '<div>As senhas iniciais aparecem só agora: a central não guarda. Copie antes de fechar e passe por telefone ou pessoalmente.</div></div><div class="tbl-wrap"><table><thead><tr><th>Hotel</th><th>Código</th><th>Usuário</th><th>Senha inicial</th></tr></thead><tbody>' + novos.map(function(h){ return '<tr><td><b>' + esc(h.nome) + '</b></td><td>' + esc(N[h.slug] || '—') + '</td><td>ADM</td><td><code>' + esc(h.senha) + '</code></td></tr>'; }).join('') + '</tbody></table></div>' : '') +
      '<div class="barra-acoes">' + (novos.length ? '<button class="btn" id="fi-cp">' + ic('ti-copy') + ' Copiar acessos</button><button class="btn pri" id="fi-ok">Já guardei as senhas</button>' : erro ? '<button class="btn" onclick="fecharModal()">Fechar</button><button class="btn pri" onclick="fxAr(\'' + id + '\')">Tentar de novo</button>' : '<button class="btn" onclick="impCartela(' + i + ')">' + ic('ti-id-badge-2') + ' Cartelas em PDF</button><button class="btn pri" onclick="impBoasVindas(' + i + ')">' + ic('ti-mail') + ' E-mail de boas-vindas</button>') + '</div>');
    if (novos.length) { prende(); $('fi-cp').onclick = function(){ copiar(txt, 'Acessos copiados.'); }; $('fi-ok').onclick = function(){ S.trava = false; final(id, erro, avisos, [], passosTxt); }; }
  }
  window.addEventListener('beforeunload', function(e){ if (S.trava) { e.preventDefault(); e.returnValue = ''; } });

  window.fxProgramasTodos = async function(b){
    var L = R().filter(function(r){ var g = prog(r); return instalado(r) && !proprio(r) && r.status !== 'encerrada' && !(g && g.atual); }), er = [];
    if (!L.length) { toast('Todos os clientes já estão em dia.'); return; }
    if (!confirmar('Publicar a versão nova dos programas em ' + pl(L.length, 'cliente', 'clientes') + ': ' + L.map(function(r){ return r.nome; }).join(', ') + '?')) return;
    if (b) b.disabled = true;
    for (var k = 0; k < L.length; k++) { toast('Publicando em ' + L[k].nome + '...'); try { await progPedir('publicar', L[k].id); } catch (e) { er.push(L[k].nome + ': ' + msgErro(e)); } }
    await recarregar(); if (er.length) modal('Programas', '<div class="erro">' + er.map(esc).join('<br>') + '</div>'); else toast('Programas em dia em todos os clientes.');
  };

  /* ---------- ajustes ---------- */
  function fxTokenTxt(){
    return '<div class="aviso">' + ic('ti-key') + '<div>A central usa um token do Supabase para instalar e publicar nos clientes. Ele fica só no cofre.</div></div><ol class="guia"><li>Entre no Supabase com prumo@athosadm.com.br e abra <a href="https://supabase.com/dashboard/account/tokens" target="_blank" rel="noopener">Access Tokens</a>.</li><li>Clique em <b>Generate new token</b> e no link <b>Create legacy token</b>. Nome: Prumo central. Em <b>Expires in</b>, escolha <b>Custom</b> e a data. Copie o código, que começa com sbp_.</li><li>No <a href="https://supabase.com/dashboard/project/' + CENTRAL + '/integrations/vault/secrets" target="_blank" rel="noopener">cofre da central</a>, edite <b>prumo_supabase_token</b> e cole o código como valor.</li><li>Anote a nova validade em Ajustes e apague o token antigo.</li></ol>';
  }
  window.telaToken = fxTokenTxt;
  window.fxToken = function(){
    modal('Token do Supabase', fxTokenTxt() + '<form class="form" id="f-tk">' + campo('tk-v', 'Validade do token atual', (S.a.token || {}).vence || '', 'date', { attrs: 'required' }) + '<div class="full barra-acoes"><button class="btn pri" type="submit">Salvar validade</button></div></form>');
    $('f-tk').addEventListener('submit', async function(ev){ ev.preventDefault(); try { await rpc('prumo_ajuste_token', { p_token: S.tk, p_vence: $('tk-v').value }); fecharModal(); await recarregar(); toast('Validade salva. O Console avisa 45 dias antes.'); } catch (e) { toast(msgErro(e)); } });
  };
  VISTAS.ajustes = function(){
    var P = ((S.a.contratos || {}).config || {}).precos || {}, A = ((S.a.contratos || {}).config || {}).athos || {}, I = S.a.instalador || {}, G = S.a.programas || {}, tk = S.a.token || {};
    var l = function(a, b){ return '<tr><td>' + a + '</td><td class="n"><b>' + brl(b) + '</b></td></tr>'; }, t = function(h, x){ return '<div><h3>' + h + '</h3><table><tbody>' + x + '</tbody></table></div>'; };
    return '<div class="topo"><div><h1>Ajustes</h1><p>Preços, dados da Athos, versões do sistema e acesso ao Console.</p></div></div>' +
      '<section class="painel"><div class="cabp"><h2>Tabela de preços</h2><button class="btn sm" onclick="ctConfig()">' + ic('ti-pencil') + ' Editar preços e dados</button></div><p class="mut">Uma tabela só, usada na proposta e no contrato. Pagamento único, sem mensalidade.</p>' + (P.pousada_sugerida ? '<div class="aviso">' + ic('ti-alert-triangle') + '<div>Os valores de Pousada são uma sugestão. Abra, ajuste e salve para confirmar.</div></div>' : '') +
      '<div class="precos">' + t('Rede', l('Prumo Controle', P.controle) + l('Hotel até 80 aptos', P.hotel_ate80) + l('81 a 200', P.hotel_81a200) + l('Acima de 200', P.hotel_acima200)) + t('Hotel independente', l('Até 80 aptos', P.prumo_hotel_ate80) + l('81 a 200', P.prumo_hotel_81a200) + l('Acima de 200', P.prumo_hotel_acima200)) + t('Pousada', l('Até ' + n(P.pousada_ate1) + ' aptos', P.pousada_f1) + l((P.pousada_ate1 + 1) + ' a ' + n(P.pousada_ate2), P.pousada_f2) + l('Acima de ' + n(P.pousada_ate2), P.pousada_f3)) + t('À parte', l('Hora técnica', P.hora) + l('Reconexão ou reativação', P.reativacao)) + '</div></section>' +
      '<section class="painel"><h2>Dados da Athos</h2><p class="mut">' + esc([A.razao, A.cnpj || 'sem CNPJ', A.cidade, A.pix ? 'PIX ' + A.pix : 'sem PIX'].filter(Boolean).join(' · ')) + '</p></section>' +
      '<section class="painel"><div class="cabp"><h2>Versões do sistema</h2><div class="acoes"><button class="btn sm" onclick="impAtualizarInstalador(this)">' + ic('ti-refresh') + ' Ler do Vale Verde</button><button class="btn sm" onclick="fxProgramasTodos(this)">' + ic('ti-cloud-upload') + ' Atualizar clientes</button></div></div><p class="mut">O Vale Verde é o modelo: o que funciona lá vira a versão dos próximos clientes.</p><table><tbody>' +
      '<tr><td>Estrutura do banco</td><td>' + (I.versao ? 'versão ' + I.versao + ', ' + dt(I.criado_em) : 'nenhuma') + '</td></tr>' + (G.programas || []).map(function(x){ return '<tr><td>Programa ' + esc({ 'r2-arquivos': 'de arquivos de segurança', 'r2-backup': 'de backup anual' }[x.slug] || x.slug) + '</td><td>versão ' + x.versao + ', ' + dt(x.em) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section class="painel"><div class="cabp"><h2>Token do Supabase</h2><button class="btn sm" onclick="fxToken()">' + ic('ti-key') + ' Trocar token</button></div><p class="mut">' + (tk.ok ? 'No cofre' + (tk.vence ? ', vale até ' + dia(tk.vence) + '. O Console avisa 45 dias antes.' : '.') : 'Falta no cofre.') + '</p></section>' +
      vgAjustes() + '<section class="painel" style="max-width:620px"><h2>Senha do Console</h2><form class="form" onsubmit="trocarSenha(event)"><div class="campo full"><label for="c-a">Senha atual</label><input id="c-a" type="password" autocomplete="current-password" required></div><div class="campo"><label for="c-n">Nova senha</label><input id="c-n" type="password" autocomplete="new-password" minlength="10" required></div><div class="campo"><label for="c-n2">Repita</label><input id="c-n2" type="password" autocomplete="new-password" minlength="10" required></div><div class="full"><button class="btn" type="submit">Salvar nova senha</button><div id="c-msg"></div></div></form></section>';
  };

  /* ---------- atividade ---------- */
  var EV = { conexao_link: 'Link do cliente gerado', conexao_autorizada: 'Cliente conectou o Supabase', conexao_projeto: 'Banco do cliente criado', conexao_pronta: 'Cliente no ar pelo link', conexao_erro: 'Instalação pelo link parou', conexao_cancelada: 'Link do cliente cancelado', conexao_revogada: 'Cliente retirou a autorização', login: 'Entrou no Console', entrada_bloqueada: 'Tentativas de entrada bloqueadas', segundo_codigo_ligado: 'Segundo código ligado', segundo_codigo_desligado: 'Segundo código desligado', codigo_reserva_usado: 'Código de reserva usado', aviso_ligado: 'Avisos ligados num aparelho', vigia_ligado: 'Vigia ligado', vigia_desligado: 'Vigia desligado', backup_refeito: 'Cópia de segurança refeita', acesso_configurado: 'Acesso configurado', senha_trocada: 'Senha trocada', rede_criada: 'Cliente cadastrado', rede_editada: 'Cadastro editado', cadastro_extra: 'Produto e hotéis do cadastro', rede_excluida: 'Cliente excluído da lista', rede_ativa: 'Acesso reativado', rede_suspensa: 'Acesso suspenso', rede_teste: 'Voltou para teste', cliente_encerrado: 'Cliente encerrado', token_trocado: 'Token do conector trocado', endereco: 'Endereço alterado',
    hotel_adicionado: 'Hotel adicionado', hotel_editado: 'Hotel editado', hotel_lixeira: 'Hotel para a lixeira', hotel_restaurado: 'Hotel restaurado', hotel_excluido: 'Hotel excluído de vez', sync_manual: 'Leitura manual', proposta_criada: 'Proposta criada', proposta_editada: 'Proposta editada', proposta_excluida: 'Proposta excluída', proposta_enviada: 'Proposta enviada', proposta_aceita: 'Proposta aceita', proposta_recusada: 'Proposta recusada', proposta_rascunho: 'Proposta voltou a rascunho', proposta_virou_cliente: 'Proposta virou cliente', precos_salvos: 'Tabela de preços salva',
    contrato_gravado: 'Contrato gravado', contrato_enviado: 'Contrato enviado', contrato_assinado: 'Contrato assinado', contrato_rascunho: 'Contrato voltou a rascunho', contrato_cancelado: 'Contrato cancelado', contrato_encerrado: 'Contrato encerrado', contrato_aptos: 'Apartamentos contratados', demo_criada: 'Demonstração liberada', instalador: 'Estrutura lida do Vale Verde', instalador_entregue: 'Instalador entregue', auto_instalar_inicio: 'Instalação automática começou', auto_instalar_pronto: 'Instalação automática concluída', auto_instalar_erro: 'Instalação automática falhou',
    programas_coletar: 'Programas lidos do Vale Verde', programas_publicar: 'Programas publicados', publicada_no_app: 'Endereço e códigos publicados', monitor_ligado: 'Monitoramento ligado', monitor_desligado: 'Monitoramento parado', monitor_parear: 'Vínculo refeito', monitor_aceito: 'Estrutura aceita', monitor_aceitar: 'Estrutura aceita', suporte_entrar: 'Entrou como suporte', token_validade: 'Validade do token anotada' };
  async function atividade(rede, el, lim){
    try {
      var E = await rpc('prumo_eventos', { p_token: S.tk, p_rede: rede || null, p_limite: lim }); if (!$(el)) return;
      $(el).innerHTML = E.length ? E.map(function(e){ var d = e.detalhe || {}, x = [d.hotel && !/^\w+$/.test(d.hotel) ? d.hotel : d.hotel || d.nome || d.numero, d.motivo, d.erro, d.aptos ? d.aptos + ' aptos' : ''].filter(Boolean); return '<div class="ev"><time>' + dt(e.em) + '</time><div><b>' + esc(EV[e.acao] || e.acao) + '</b>' + (!rede && e.slug ? ' · <a href="#cliente/' + esc(e.slug) + '">' + esc(e.rede) + '</a>' : '') + (x.length ? ' · ' + esc(x.join(' · ')) : '') + '</div></div>'; }).join('') : '<div class="vazio">Nada registrado ainda.</div>';
    } catch (e) { if ($(el)) $(el).innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  }
  VISTAS.eventos = function(){
    setTimeout(function(){ atividade(null, 'ev-l', 200); }, 0);
    return '<div class="topo"><div><h1>Atividade</h1><p>As últimas 200 ações no Console.</p></div><div class="campo" style="min-width:240px"><label for="ev-r">Cliente</label><select id="ev-r" onchange="fxEventos(this.value)"><option value="">Todos</option>' + R().map(function(r){ return '<option value="' + r.id + '">' + esc(r.nome) + '</option>'; }).join('') + '</select></div></div><section class="painel" id="ev-l"><div class="vazio">Carregando...</div></section>';
  };
  window.fxEventos = function(id){ atividade(id || null, 'ev-l', 200); };
})();
