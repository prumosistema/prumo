/* Prumo Console: contratos, aditivos e parcelas.
   Usa a central: prumo_contratos_dados, prumo_contrato_gravar, prumo_contrato_texto, prumo_contrato_status,
   prumo_parcela_pagar, prumo_contrato_excluir, prumo_contrato_config_salvar. Modelo de texto: versao 1. */
(function(){
  var CT = { d: null };
  AO_CARREGAR.push(function(a){ CT.d = a.contratos; CT.extra = a.extra || {}; });
  VISTAS.contratos = vContratos;
  var TIPOS = {
    contrato_controle: 'Contrato · Prumo Controle (rede)',
    contrato_hotel: 'Contrato · Prumo Hotel (hotel ou pousada)',
    aditivo_inclusao: 'Aditivo · Inclusão de hotel',
    aditivo_conversao: 'Aditivo · Conversão para Prumo Controle',
    aditivo_exclusao: 'Aditivo · Exclusão de hotel',
    aditivo_servicos: 'Aditivo · Serviços extras'
  };
  var SIT = { rascunho: ['Rascunho', 'off'], enviado: ['Enviado', 'teste'], assinado: ['Assinado', 'ok'], encerrado: ['Encerrado', 'off'], cancelado: ['Cancelado', 'off'] };
  var MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

  async function carregarCt(){ await recarregar(); }

  /* ---------- utilitarios ---------- */
  function brl(v){ return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dataBr(s){ if (!s) return '-'; if (String(s).length > 10) return new Date(s).toLocaleDateString('pt-BR'); var p = String(s).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function hojeIso(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function localData(cidade){ var d = new Date(); return (cidade || 'Canela/RS') + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); }
  function ext(n){
    n = Math.round(Number(n || 0) * 100);
    var reais = Math.floor(n / 100), cent = n % 100;
    var U = ['','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
    var D = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
    var C = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
    function ate999(x){
      if (x === 0) return ''; if (x === 100) return 'cem';
      var c = Math.floor(x / 100), r = x % 100, p = [];
      if (c) p.push(C[c]);
      if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
      return p.join(' e ');
    }
    function inteiro(x){
      if (x === 0) return 'zero';
      var mi = Math.floor(x / 1e6), mil = Math.floor((x % 1e6) / 1000), r = x % 1000, p = [];
      if (mi) p.push(ate999(mi) + (mi === 1 ? ' milhão' : ' milhões'));
      if (mil) p.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
      if (r) p.push(ate999(r));
      if (p.length > 1) { var u = p.pop(); return p.join(', ') + ((r && (r < 100 || r % 100 === 0)) ? ' e ' : ' ') + u; }
      return p[0];
    }
    var t = inteiro(reais) + (reais === 1 ? ' real' : ' reais');
    if (reais && (reais % 1000000 === 0)) t = inteiro(reais) + ' de reais';
    if (cent) t += ' e ' + inteiro(cent) + (cent === 1 ? ' centavo' : ' centavos');
    return t;
  }
  // a primeira parcela leva os centavos que sobram, igual ao que a central grava
  function parcTxt(t, q){ var c = Math.round(t * 100), b = Math.floor(c / q), s = c - b * q; return s ? ', a primeira de ' + vx((b + s) / 100) + ' e as demais de ' + vx(b / 100) : ' de ' + vx(b / 100); }
  function vx(v){ return '<b>' + brl(v) + '</b> (' + esc(ext(v)) + ')'; }
  function precoHotel(aptos, isolado, pousada){
    var P = (CT.d && CT.d.config && CT.d.config.precos) || {}, a = Number(aptos) || 0;
    if (isolado && pousada) return Number(a <= P.pousada_ate1 ? P.pousada_f1 : a <= P.pousada_ate2 ? P.pousada_f2 : P.pousada_f3) || 0;
    var pre = isolado ? 'prumo_hotel_' : 'hotel_';
    return Number(a <= 80 ? P[pre + 'ate80'] : a <= 200 ? P[pre + '81a200'] : P[pre + 'acima200']) || 0;
  }
  function rede(id){ return (S.d.redes || []).filter(function(r){ return r.id === id; })[0] || {}; }
  function contrato(id){ return ((CT.d && CT.d.contratos) || []).filter(function(c){ return c.id === id; })[0]; }
  function parcelasDe(id){ return ((CT.d && CT.d.parcelas) || []).filter(function(p){ return p.contrato_id === id; }); }
  function pago(id){ return parcelasDe(id).filter(function(p){ return p.paga_em; }).reduce(function(s, p){ return s + Number(p.valor); }, 0); }
  function atrasadas(id){ var h = hojeIso(), c = contrato(id); if (!c || (c.status !== 'enviado' && c.status !== 'assinado')) return []; return parcelasDe(id).filter(function(p){ return !p.paga_em && p.vencimento < h; }); }

  /* ---------- tela ---------- */
  function vContratos(){
    var topo = '<div class="topo"><div><h1>Contratos</h1><p>Contratos, aditivos e parcelas de cada cliente. Um hotel só entra no sistema com o documento correspondente.</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="ctConfig()"><i class="ti ti-settings" aria-hidden="true"></i> Dados e preços</button>' +
      '<button class="btn pri" onclick="ctForm()"><i class="ti ti-file-plus" aria-hidden="true"></i> Novo documento</button></div></div>';
    if (!CT.d) return topo + '<section class="painel"><div class="vazio">Carregando...</div></section>';
    var A = CT.d.config.athos || {};
    var falta = ['cnpj', 'endereco', 'cpf', 'pix'].filter(function(k){ return !A[k]; });
    var aviso = falta.length ? '<div class="aviso" style="margin-bottom:14px"><i class="ti ti-alert-triangle" aria-hidden="true"></i><div>Faltam dados da Athos para os contratos (' + falta.map(function(k){ return { cnpj: 'CNPJ', endereco: 'endereço', cpf: 'CPF do representante', pix: 'chave PIX' }[k]; }).join(', ') + '). Preencha em <b>Dados e preços</b>.</div></div>' : '';
    var C = CT.d.contratos || [];
    var porRede = {};
    C.forEach(function(c){ (porRede[c.rede_id] = porRede[c.rede_id] || []).push(c); });
    var tot = C.filter(function(c){ return c.status === 'assinado' || c.status === 'enviado'; });
    var aberto = tot.reduce(function(s, c){ return s + Number(c.total) - pago(c.id); }, 0);
    var atr = tot.reduce(function(s, c){ return s + atrasadas(c.id).length; }, 0);
    var kp = '<div class="kpis">' + kpi('Documentos', n(C.length), C.filter(function(c){ return c.status === 'assinado'; }).length + ' assinados') +
      kpi('Contratado', brl(tot.reduce(function(s, c){ return s + Number(c.total); }, 0)), 'enviados e assinados') +
      kpi('Em aberto', brl(aberto), atr ? atr + ' parcela(s) atrasada(s)' : 'sem atraso') + '</div>';
    var blocos = Object.keys(porRede).map(function(rid){
      var r = rede(rid), L = porRede[rid];
      return '<section class="painel"><h2><a href="#cliente/' + esc(r.slug) + '">' + esc(r.nome || 'Cliente removido') + '</a></h2>' + ctTabela(L) + '</section>';
    }).join('');
    return topo + aviso + kp + (blocos || '<section class="painel"><div class="vazio">Nenhum documento ainda. Aceite uma proposta ou clique em Novo documento.</div></section>');
  }
  window.ctTabela = function(L){
    return '<div class="tbl-wrap"><table><thead><tr>' +
        '<th>Número</th><th>Documento</th><th>Situação</th><th class="n">Total</th><th class="n">Pago</th><th>Parcelas</th><th></th></tr></thead><tbody>' +
        L.map(function(c){
          var s = SIT[c.status] || [c.status, 'off'], ps = parcelasDe(c.id), at = atrasadas(c.id);
          return '<tr><td><b>' + esc(c.numero) + '</b><div class="sync">' + dataBr(c.criado_em) + '</div></td><td>' + esc(TIPOS[c.tipo] || c.tipo) + '</td>' +
            '<td><span class="pill ' + s[1] + '">' + s[0] + '</span></td><td class="n">' + brl(c.total) + '</td><td class="n">' + brl(pago(c.id)) + '</td>' +
            '<td>' + (ps.length ? ps.filter(function(p){ return p.paga_em; }).length + ' de ' + ps.length + (at.length ? ' <span style="color:var(--urg);font-weight:700">· ' + at.length + ' atrasada(s)</span>' : '') : '-') + '</td>' +
            '<td style="text-align:right;white-space:nowrap"><button class="btn sm" onclick="ctAbrir(\'' + c.id + '\')">Abrir</button></td></tr>';
        }).join('') + '</tbody></table></div>';
  };

  /* ---------- configuracao ---------- */
  window.ctConfig = function(){
    var A = CT.d.config.athos || {}, P = CT.d.config.precos || {};
    function c(id, rot, v, tipo, o){ return campo(id, rot, v, tipo, o); }
    modal('Dados da Athos e tabela de preços', '<form class="form" id="f-ctc">' +
      '<div class="full rot">Athos (Licenciante)</div>' +
      c('ca-razao', 'Razão social', A.razao) + c('ca-cnpj', 'CNPJ', A.cnpj) +
      c('ca-end', 'Endereço completo', A.endereco, 'text', { full: true }) + c('ca-cid', 'Cidade/UF', A.cidade) + c('ca-cep', 'CEP', A.cep) +
      c('ca-rep', 'Representante', A.representante) + c('ca-cargo', 'Cargo', A.cargo) + c('ca-cpf', 'CPF do representante', A.cpf) +
      c('ca-qual', 'Nacionalidade e estado civil', A.qualificacao, 'text', { dica: 'Ex.: brasileiro, casado' }) +
      c('ca-pix', 'Chave PIX (CNPJ da Athos)', A.pix) + c('ca-email', 'E-mail de suporte', A.email, 'email') + c('ca-foro', 'Foro', A.foro) +
      '<div class="full rot" style="margin-top:8px">Tabela de preços (R$)</div>' +
      c('cp-controle', 'Prumo Controle (rede)', P.controle, 'number') +
      c('cp-h1', 'Hotel na rede · até 80 aptos', P.hotel_ate80, 'number') + c('cp-h2', 'Hotel na rede · 81 a 200 aptos', P.hotel_81a200, 'number') + c('cp-h3', 'Hotel na rede · acima de 200', P.hotel_acima200, 'number') +
      c('cp-i1', 'Prumo Hotel isolado · até 80', P.prumo_hotel_ate80, 'number') + c('cp-i2', 'Prumo Hotel isolado · 81 a 200', P.prumo_hotel_81a200, 'number') + c('cp-i3', 'Prumo Hotel isolado · acima de 200', P.prumo_hotel_acima200, 'number') +
      '<div class="full rot" style="margin-top:8px">Pousadas (R$)</div>' + c('cp-pa1', 'Faixa 1: até quantos aptos', P.pousada_ate1, 'number') + c('cp-pv1', 'Valor da faixa 1', P.pousada_f1, 'number') +
      c('cp-pa2', 'Faixa 2: até quantos aptos', P.pousada_ate2, 'number') + c('cp-pv2', 'Valor da faixa 2', P.pousada_f2, 'number') + c('cp-pv3', 'Acima da faixa 2', P.pousada_f3, 'number') +
      c('cp-hora', 'Hora técnica', P.hora, 'number') + c('cp-reat', 'Reconexão ou reativação', P.reativacao, 'number') +
      '<div class="full rot" style="margin-top:8px">Condições do contrato</div>' +
      c('cp-sup', 'Suporte incluído (meses)', P.suporte_meses, 'number') + c('cp-impl', 'Prazo de implantação (dias)', P.implantacao_dias, 'number') +
      c('cp-tr', 'Treinamento da rede (horas)', P.treino_rede_h, 'number') + c('cp-th', 'Treinamento por hotel (horas)', P.treino_hotel_h, 'number') +
      c('cp-malt', 'Multa por alteração do sistema (%)', P.multa_alteracao, 'number') + c('cp-mconf', 'Multa por confidencialidade (R$)', P.multa_confid, 'number') +
      '<div class="full rot" style="margin-top:8px">Propostas</div>' + c('cp-vd', 'Validade (dias)', P.validade_dias, 'number') + c('cp-ap', 'Aptos quando o contato não informa', P.aptos_padrao, 'number') + c('cp-inf', 'Texto sobre o banco de dados', P.infra_texto, 'text', { full: true }) +
      '<div class="full" id="ctc-msg"></div><div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" type="submit">Salvar</button></div></form>');
    $('f-ctc').addEventListener('submit', async function(ev){
      ev.preventDefault();
      var v = function(id){ return $(id).value.trim(); }, nm = function(id){ return Number($(id).value) || 0; };
      var athos = { razao: v('ca-razao'), cnpj: v('ca-cnpj'), endereco: v('ca-end'), cidade: v('ca-cid'), cep: v('ca-cep'), representante: v('ca-rep'),
        cargo: v('ca-cargo'), cpf: v('ca-cpf'), qualificacao: v('ca-qual'), pix: v('ca-pix'), email: v('ca-email'), foro: v('ca-foro') };
      var precos = { controle: nm('cp-controle'), hotel_ate80: nm('cp-h1'), hotel_81a200: nm('cp-h2'), hotel_acima200: nm('cp-h3'),
        prumo_hotel_ate80: nm('cp-i1'), prumo_hotel_81a200: nm('cp-i2'), prumo_hotel_acima200: nm('cp-i3'), hora: nm('cp-hora'), reativacao: nm('cp-reat'),
        suporte_meses: nm('cp-sup'), implantacao_dias: nm('cp-impl'), treino_rede_h: nm('cp-tr'), treino_hotel_h: nm('cp-th'), multa_alteracao: nm('cp-malt'), multa_confid: nm('cp-mconf'),
        pousada_ate1: nm('cp-pa1'), pousada_ate2: nm('cp-pa2'), pousada_f1: nm('cp-pv1'), pousada_f2: nm('cp-pv2'), pousada_f3: nm('cp-pv3'), validade_dias: nm('cp-vd') || 30, aptos_padrao: nm('cp-ap') || 80, infra_texto: v('cp-inf') };
      if (!(precos.pousada_ate1 > 0 && precos.pousada_ate2 > precos.pousada_ate1)) { $('ctc-msg').innerHTML = '<div class="erro">As faixas de Pousada precisam ser crescentes.</div>'; return; }
      try { await rpc('prumo_contrato_config_salvar', { p_token: S.tk, p_athos: athos, p_precos: precos }); fecharModal(); toast('Dados salvos. Valem para os próximos documentos.'); await carregarCt(); }
      catch (e) { $('ctc-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
    });
  };

  /* ---------- formulario ---------- */
  var F = null;
  window.ctForm = function(id, pre){
    pre = pre || {};
    var c = id ? contrato(id) : null;
    var R = (S.d.redes || []).filter(function(r){ return r.status !== 'encerrada'; });
    if (!R.length) { toast('Cadastre o cliente primeiro.'); return; }
    F = { id: c ? c.id : '', rede_id: c ? c.rede_id : pre.rede_id || R[0].id, tipo: c ? c.tipo : pre.tipo || (R[0].produto === 'hotel' ? 'contrato_hotel' : 'contrato_controle'), pai_id: c ? c.pai_id : pre.pai || '', proposta: c ? c.proposta_id : pre.proposta || null,
      cliente: c ? Object.assign({}, c.cliente) : null, itens: c ? JSON.parse(JSON.stringify(c.itens)) : [],
      desconto: c ? c.desconto : 0, desconto_motivo: c ? (c.desconto_motivo || '') : '', parcelas_n: c ? c.parcelas_n : 1,
      primeira_em: c ? (c.primeira_em || '') : hojeIso(), local_data: c ? (c.local_data || '') : localData((CT.d.config.athos || {}).cidade), obs: c ? (c.obs || '') : '' };
    if (!F.cliente) F.cliente = clienteBase(F.rede_id);
    if (!c) itensPadrao();
    if (!c && !F.pai_id && F.tipo.indexOf('aditivo') === 0) { var pp = (CT.d.contratos || []).filter(function(x){ return x.rede_id === F.rede_id && x.tipo.indexOf('contrato') === 0 && x.status !== 'cancelado'; })[0]; if (pp) F.pai_id = pp.id; }
    desenhaForm();
  };
  function clienteBase(rid){
    var ult = ((CT.d && CT.d.contratos) || []).filter(function(x){ return x.rede_id === rid; }).slice(-1)[0];
    if (ult) return Object.assign({}, ult.cliente);
    var r = rede(rid);
    return { razao: r.nome || '', cnpj: '', endereco: '', representante: r.contato_nome || '', cargo: '', cpf: '', email: r.contato_email || '', responsavel: '' };
  }
  function itensPadrao(){
    var P = CT.d.config.precos || {}, ex = (CT.extra || {})[F.rede_id] || {}, r0 = rede(F.rede_id);
    if (F.tipo === 'contrato_controle') F.itens = [{ tipo: 'controle', descricao: 'Licença e implantação do Prumo Controle', valor: Number(P.controle) || 0 }];
    else if (F.tipo === 'aditivo_conversao') F.itens = [{ tipo: 'controle', descricao: 'Conversão para Prumo Controle (licença e implantação)', valor: Number(P.controle) || 0 }];
    else if (F.tipo === 'aditivo_servicos') F.itens = [{ tipo: 'servico', descricao: '', valor: 0 }];
    else F.itens = [];
    var pr = F.proposta && fxProp(F.proposta), pousada = r0.categoria === 'pousada', iso = F.tipo === 'contrato_hotel', plano = ex.hoteis_plano || [];
    if (F.tipo.indexOf('contrato') === 0 && plano.length) {
      // hoteis, aptos e valores ja vem do cadastro; da proposta, quando houver, vem o valor combinado
      var vi = (pr && pr.valores && pr.valores.itens) || [];
      plano.forEach(function(h, k){ var q = vi[k] && Number(vi[k].aptos) === Number(h.aptos) ? vi[k] : null; F.itens.push({ tipo: 'hotel', nome: h.nome, slug: h.slug, aptos: h.aptos, valor: q ? q.valor : precoHotel(h.aptos, iso, pousada), auto: true, slug0: true }); });
      if (pr && Number(pr.valores.desconto)) { F.desconto = pr.valores.desconto; F.desconto_motivo = 'conforme proposta ' + pr.numero; }
      return;
    }
    if (F.tipo === 'contrato_hotel' || F.tipo === 'contrato_controle' || F.tipo === 'aditivo_inclusao') {
      if (!F.itens.some(function(i){ return i.tipo === 'hotel'; })) {
        var r = rede(F.rede_id), um = F.tipo === 'contrato_hotel';
        F.itens.push({ tipo: 'hotel', nome: um ? (r.nome || '') : '', slug: um ? (r.slug || '') : '', aptos: '', valor: 0, auto: true, slug0: um });
      }
    }
    if (F.tipo === 'aditivo_exclusao') F.itens = [{ tipo: 'exclusao', nome: '', slug: '', data: hojeIso(), valor: 0 }];
  }
  function total(){
    var s = F.itens.reduce(function(a, i){ return a + (Number(i.valor) || 0); }, 0);
    return Math.max(0, Math.round((s - (Number(F.desconto) || 0)) * 100) / 100);
  }
  function desenhaForm(){
    var R = (S.d.redes || []).filter(function(r){ return r.status !== 'encerrada'; });
    var pais = ((CT.d && CT.d.contratos) || []).filter(function(c){ return c.rede_id === F.rede_id && c.tipo.indexOf('contrato') === 0 && c.status !== 'cancelado'; });
    var adit = F.tipo.indexOf('aditivo') === 0, isolado = F.tipo === 'contrato_hotel';
    var hoteisRede = (rede(F.rede_id).hoteis || []).filter(function(h){ return !h.lixeira; });
    var cl = F.cliente || {};
    function lin(i, k){
      if (i.tipo === 'controle') return '<div class="ct-l"><span style="flex:3">' + esc(i.descricao) + '</span><input type="number" step="0.01" min="0" data-k="' + k + '" data-c="valor" value="' + esc(i.valor) + '" aria-label="Valor" style="width:140px"></div>';
      if (i.tipo === 'servico') return '<div class="ct-l"><input type="text" data-k="' + k + '" data-c="descricao" value="' + esc(i.descricao) + '" placeholder="Descrição do serviço" style="flex:3" aria-label="Descrição">' +
        '<input type="number" step="0.01" min="0" data-k="' + k + '" data-c="valor" value="' + esc(i.valor) + '" style="width:140px" aria-label="Valor"><button type="button" class="btn sm del" data-del="' + k + '" aria-label="Tirar">x</button></div>';
      if (i.tipo === 'exclusao') return '<div class="ct-l"><select data-k="' + k + '" data-c="slug" style="flex:3" aria-label="Hotel">' + '<option value="">Escolha o hotel</option>' +
        hoteisRede.map(function(h){ return '<option value="' + esc(h.slug) + '"' + (h.slug === i.slug ? ' selected' : '') + '>' + esc(h.nome) + '</option>'; }).join('') + '</select>' +
        '<input type="date" data-k="' + k + '" data-c="data" value="' + esc(i.data || '') + '" aria-label="Data da retirada" style="width:170px"></div>';
      return '<div class="ct-l"><input type="text" data-k="' + k + '" data-c="nome" value="' + esc(i.nome) + '" placeholder="Nome do hotel" style="flex:3" aria-label="Nome do hotel">' +
        '<input type="text" data-k="' + k + '" data-c="slug" value="' + esc(i.slug) + '" placeholder="identificador" style="flex:2" aria-label="Identificador" list="ct-slugs">' +
        '<input type="number" min="1" data-k="' + k + '" data-c="aptos" value="' + esc(i.aptos) + '" placeholder="aptos" style="width:90px" aria-label="Apartamentos">' +
        '<input type="number" step="0.01" min="0" data-k="' + k + '" data-c="valor" value="' + esc(i.valor) + '" style="width:130px" aria-label="Valor">' +
        '<button type="button" class="btn sm del" data-del="' + k + '" aria-label="Tirar hotel">x</button></div>';
    }
    modal(F.id ? 'Editar rascunho' : 'Novo documento', '<style>.ct-l{display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap}.ct-l input,.ct-l select{padding:9px 11px;border:1px solid var(--s3);border-radius:8px;font:inherit;min-width:0}</style>' +
      '<form class="form" id="f-ct">' +
      '<div class="campo"><label for="ct-rede">Cliente (rede ou hotel)</label><select id="ct-rede"' + (F.id ? ' disabled' : '') + '>' + R.map(function(r){ return '<option value="' + r.id + '"' + (r.id === F.rede_id ? ' selected' : '') + '>' + esc(r.nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo"><label for="ct-tipo">Documento</label><select id="ct-tipo"' + (F.id ? ' disabled' : '') + '>' + Object.keys(TIPOS).map(function(k){ return '<option value="' + k + '"' + (k === F.tipo ? ' selected' : '') + '>' + TIPOS[k] + '</option>'; }).join('') + '</select></div>' +
      (adit ? '<div class="campo full"><label for="ct-pai">Contrato principal</label><select id="ct-pai"' + (F.id ? ' disabled' : '') + '><option value="">Escolha</option>' + pais.map(function(c){ return '<option value="' + c.id + '"' + (c.id === F.pai_id ? ' selected' : '') + '>' + esc(c.numero + ' · ' + (TIPOS[c.tipo] || '') + ' · ' + (SIT[c.status] || [c.status])[0]) + '</option>'; }).join('') + '</select>' +
        (pais.length ? '' : '<div class="dica" style="color:var(--urg)">Este cliente ainda não tem contrato principal.</div>') + '</div>' : '') +
      '<div class="full rot" style="margin-top:8px">Dados do cliente (Contratante)</div>' +
      campo('cc-razao', 'Razão social', cl.razao) + campo('cc-cnpj', 'CNPJ', cl.cnpj) + campo('cc-end', 'Endereço completo', cl.endereco, 'text', { full: true }) +
      campo('cc-rep', 'Representante legal', cl.representante) + campo('cc-cargo', 'Cargo', cl.cargo) + campo('cc-cpf', 'CPF do representante', cl.cpf) +
      campo('cc-email', 'E-mail para comunicações', cl.email, 'email') + campo('cc-resp', 'Responsável operacional', cl.responsavel) +
      '<div class="full rot" style="margin-top:8px">Itens</div><div class="full" id="ct-itens">' + F.itens.map(lin).join('') + '</div>' +
      '<datalist id="ct-slugs">' + hoteisRede.map(function(h){ return '<option value="' + esc(h.slug) + '">' + esc(h.nome) + '</option>'; }).join('') + '</datalist>' +
      '<div class="full" style="display:flex;gap:8px;flex-wrap:wrap">' +
        (F.tipo === 'contrato_controle' || F.tipo === 'aditivo_inclusao' || F.tipo === 'aditivo_conversao' ? '<button type="button" class="btn sm" id="ct-addh">+ Hotel</button>' : '') +
        (F.tipo === 'aditivo_servicos' ? '<button type="button" class="btn sm" id="ct-adds">+ Serviço</button>' : '') +
        '<span style="font-size:13px;color:var(--mut);align-self:center">' + (isolado ? (rede(F.rede_id).categoria === 'pousada' ? 'Pousada' : 'Hotel independente') + ': preço pela faixa de aptos da tabela.' : 'Hotéis: preço pela faixa de aptos da tabela; dá para ajustar o valor.') + '</span></div>' +
      '<div class="full rot" style="margin-top:8px">Pagamento</div>' +
      campo('ct-desc', 'Desconto (R$)', F.desconto, 'number', { attrs: 'step="0.01" min="0"' }) + campo('ct-descm', 'Motivo do desconto', F.desconto_motivo) +
      campo('ct-parc', 'Parcelas', F.parcelas_n, 'number', { attrs: 'min="1" max="36"' }) + campo('ct-prim', 'Vencimento da 1ª parcela', F.primeira_em, 'date') +
      campo('ct-local', 'Local e data do documento', F.local_data, 'text', { full: true }) +
      '<div class="full" id="ct-tot" style="font-size:15px"></div>' +
      '<div class="full" id="ct-msg"></div>' +
      '<div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" type="submit">Gerar e salvar rascunho</button></div></form>');
    function mostraTot(){
      var t = total(), n = Math.max(1, Number($('ct-parc').value) || 1);
      $('ct-tot').innerHTML = 'Total: <b>' + brl(t) + '</b>' + (t ? ' · ' + n + 'x de ' + brl(t / n) : '');
    }
    function lerCliente(){ F.cliente = { razao: $('cc-razao').value.trim(), cnpj: $('cc-cnpj').value.trim(), endereco: $('cc-end').value.trim(), representante: $('cc-rep').value.trim(),
      cargo: $('cc-cargo').value.trim(), cpf: $('cc-cpf').value.trim(), email: $('cc-email').value.trim(), responsavel: $('cc-resp').value.trim() }; }
    function lerPag(){ F.desconto = Number($('ct-desc').value) || 0; F.desconto_motivo = $('ct-descm').value.trim(); F.parcelas_n = Math.max(1, Number($('ct-parc').value) || 1);
      F.primeira_em = $('ct-prim').value; F.local_data = $('ct-local').value.trim(); }
    mostraTot();
    if (!F.id) {
      $('ct-rede').onchange = function(){ lerPag(); F.rede_id = this.value; F.proposta = null; F.desconto = 0; F.desconto_motivo = ''; F.cliente = clienteBase(F.rede_id); F.pai_id = ''; itensPadrao(); desenhaForm(); };
      $('ct-tipo').onchange = function(){ lerCliente(); lerPag(); F.tipo = this.value; F.pai_id = ''; itensPadrao(); desenhaForm(); };
      if ($('ct-pai')) $('ct-pai').onchange = function(){ F.pai_id = this.value; };
    }
    $('ct-itens').addEventListener('input', function(e){
      var k = +e.target.dataset.k, c = e.target.dataset.c; if (isNaN(k)) return;
      var it = F.itens[k]; it[c] = e.target.value;
      if (c === 'aptos' && it.tipo === 'hotel' && it.auto !== false) {
        it.valor = precoHotel(it.aptos, isolado, rede(F.rede_id).categoria === 'pousada');
        var vi = document.querySelector('#ct-itens input[data-k="' + k + '"][data-c="valor"]'); if (vi) vi.value = it.valor;
      }
      if (c === 'valor' && it.tipo === 'hotel') it.auto = false;
      if (c === 'slug' && it.tipo === 'exclusao') { var h = hoteisRede.filter(function(x){ return x.slug === it.slug; })[0]; it.nome = h ? h.nome : ''; }
      if (c === 'nome' && it.tipo === 'hotel' && !it.slugMexido && !it.slug0) {
        var ex = (CT.extra || {})[F.rede_id] || {}, pref = (ex.prefixo_hoteis || '').trim().toLowerCase(), s = String(it.nome);
        if (pref && s.toLowerCase().indexOf(pref) === 0) s = s.slice(pref.length);
        it.slug = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
        var si = document.querySelector('#ct-itens input[data-k="' + k + '"][data-c="slug"]'); if (si) si.value = it.slug;
      }
      if (c === 'slug' && it.tipo === 'hotel') it.slugMexido = true;
      mostraTot();
    });
    $('ct-itens').addEventListener('change', function(e){ if (e.target.tagName === 'SELECT') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
    $('ct-itens').addEventListener('click', function(e){ var b = e.target.closest('[data-del]'); if (!b) return; lerCliente(); lerPag(); F.itens.splice(+b.dataset.del, 1); desenhaForm(); });
    ['ct-desc', 'ct-parc'].forEach(function(id){ $(id).addEventListener('input', function(){ F.desconto = Number($('ct-desc').value) || 0; mostraTot(); }); });
    if ($('ct-addh')) $('ct-addh').onclick = function(){ lerCliente(); lerPag(); F.itens.push({ tipo: 'hotel', nome: '', slug: '', aptos: '', valor: 0, auto: true }); desenhaForm(); };
    if ($('ct-adds')) $('ct-adds').onclick = function(){ lerCliente(); lerPag(); F.itens.push({ tipo: 'servico', descricao: '', valor: 0 }); desenhaForm(); };
    $('f-ct').addEventListener('submit', async function(ev){
      ev.preventDefault(); lerCliente(); lerPag();
      var bt2 = ev.target.querySelector('.btn.pri'), m = $('ct-msg');
      if (F.tipo.indexOf('aditivo') === 0 && !F.pai_id && $('ct-pai')) F.pai_id = $('ct-pai').value;
      var erro = validar(); if (erro) { m.innerHTML = '<div class="erro">' + esc(erro) + '</div>'; return; }
      bt2.disabled = true;
      try {
        var itens = F.itens.map(function(i){ var o = Object.assign({}, i); delete o.auto; delete o.slugMexido; delete o.slug0; if (o.aptos !== undefined) o.aptos = String(o.aptos); o.valor = Number(o.valor) || 0; return o; });
        var doc = { id: F.id, rede_id: F.rede_id, tipo: F.tipo, pai_id: F.pai_id || '', cliente: F.cliente, itens: itens, desconto: F.desconto, desconto_motivo: F.desconto_motivo,
          total: total(), parcelas_n: F.parcelas_n, primeira_em: F.primeira_em, local_data: F.local_data, obs: F.obs };
        doc.texto = gerarTexto(doc, '(número gerado ao salvar)');
        var res = await rpc('prumo_contrato_gravar', { p_token: S.tk, d: doc });
        F.id = doc.id = res.id; // se a segunda gravacao falhar, o proximo clique nao cria outro documento
        if (F.proposta) await rpc('prumo_contrato_proposta', { p_token: S.tk, p_id: res.id, p_proposta: F.proposta });
        await carregarCt();
        var c = contrato(res.id); doc.texto = gerarTexto(Object.assign({}, doc, { id: res.id }), c.numero);
        doc.id = res.id; await rpc('prumo_contrato_gravar', { p_token: S.tk, d: doc });
        await carregarCt();
        ctAbrir(res.id);
      } catch (e) { m.innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; bt2.disabled = false; }
    });
  }
  function validar(){
    var c = F.cliente;
    if (!c.razao) return 'Informe a razão social do cliente.';
    if (F.tipo.indexOf('aditivo') === 0 && !F.pai_id) return 'Escolha o contrato principal do aditivo.';
    if (!F.itens.length) return 'Inclua pelo menos um item.';
    for (var k = 0; k < F.itens.length; k++) {
      var i = F.itens[k];
      if (i.tipo === 'hotel') {
        if (!i.nome || String(i.nome).trim().length < 3) return 'Informe o nome de cada hotel.';
        if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(i.slug || '')) return 'Identificador inválido em ' + i.nome + ' (minúsculas, números e hífen).';
        if (!(Number(i.aptos) >= 1)) return 'Informe os apartamentos de ' + i.nome + '.';
      }
      if (i.tipo === 'exclusao' && !i.slug) return 'Escolha o hotel que sai.';
      if (i.tipo === 'servico' && !String(i.descricao || '').trim()) return 'Descreva o serviço.';
    }
    if (F.tipo === 'contrato_hotel' && F.itens.filter(function(i){ return i.tipo === 'hotel'; }).length !== 1) return 'Prumo Hotel tem um hotel só.';
    if (total() > 0 && !F.primeira_em) return 'Informe o vencimento da 1ª parcela.';
    return '';
  }

  /* ---------- texto do documento (modelo versao 1) ---------- */
  function gerarTexto(d, numero){
    var A = (CT.d.config.athos || {}), P = (CT.d.config.precos || {}), cl = d.cliente || {}, r = rede(d.rede_id);
    var pai = d.pai_id ? contrato(d.pai_id) : null;
    var H = d.itens.filter(function(i){ return i.tipo === 'hotel'; }), ctrl = d.itens.filter(function(i){ return i.tipo === 'controle'; })[0];
    var B = function(t){ return '<b>' + esc(t || '[a preencher]') + '</b>'; }, Q = function(t){ return esc(t || '[a preencher]'); };
    var caminho = 'athosadm.com.br/prumo/' + (r.slug || '[cliente]') + '/';
    var nP = d.parcelas_n || 1, tot = Number(d.total) || 0;
    var cab = '<style>body{font-family:Georgia,"Times New Roman",serif;font-size:12pt;line-height:1.5;color:#111;max-width:760px;margin:24px auto;padding:0 24px}' +
      'h1{font-size:15pt;text-align:center;margin:0 0 4px}h2{font-size:12pt;margin:22px 0 6px;text-transform:uppercase}p{margin:6px 0;text-align:justify}' +
      'table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #999;padding:5px 7px;font-size:11pt;text-align:left}th{background:#f0f0f0}' +
      '.c{text-align:center}.ass{margin-top:40px;display:flex;gap:40px;flex-wrap:wrap}.ass div{flex:1;min-width:240px;border-top:1px solid #111;padding-top:6px;text-align:center}</style>';
    var partes = '<p><b>LICENCIANTE:</b> ' + B(A.razao) + ', pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ' + B(A.cnpj) + ', com sede em ' + Q(A.endereco) + ', ' + Q(A.cidade) +
      (A.cep ? ', CEP ' + esc(A.cep) : '') + ', neste ato representada por seu ' + Q(A.cargo) + ', ' + Q(A.representante) + (A.qualificacao ? ', ' + esc(A.qualificacao) : '') + ', inscrito no CPF sob o nº ' + Q(A.cpf) + ', doravante denominada <b>ATHOS</b>.</p>' +
      '<p><b>LICENCIADA:</b> ' + B(cl.razao) + ', pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ' + B(cl.cnpj) + ', com sede em ' + Q(cl.endereco) + ', neste ato representada por ' + Q(cl.representante) +
      ', ' + Q(cl.cargo) + ', inscrito no CPF sob o nº ' + Q(cl.cpf) + ', doravante denominada <b>CONTRATANTE</b>.</p>';
    var assin = '<p class="c" style="margin-top:24px">' + esc(d.local_data || localData(A.cidade)) + '.</p><div class="ass"><div><b>' + esc(A.razao || 'ATHOS') + '</b><br>' + esc(A.representante || '') + ' · ' + esc(A.cargo || '') + '</div>' +
      '<div><b>' + esc(cl.razao || 'CONTRATANTE') + '</b><br>' + esc(cl.representante || '') + ' · ' + esc(cl.cargo || '') + '</div></div>';
    var testem = '<p style="margin-top:28px"><b>Testemunhas:</b></p><p>1. Nome: ______________________ CPF: ______________________</p><p>2. Nome: ______________________ CPF: ______________________</p>';
    function tabHoteis(lista){
      if (!lista.length) return '';
      var tA = 0, tV = 0;
      return '<table><thead><tr><th>#</th><th>Hotel</th><th>Aptos</th><th>Endereço de acesso</th><th>Valor</th></tr></thead><tbody>' + lista.map(function(h, k){
        tA += Number(h.aptos) || 0; tV += Number(h.valor) || 0;
        var end = (d.tipo === 'contrato_hotel') ? caminho : caminho + h.slug + '/';
        return '<tr><td>' + (k + 1) + '</td><td>' + esc(h.nome) + '</td><td>' + esc(h.aptos) + '</td><td>' + esc(end) + '</td><td>' + brl(h.valor) + '</td></tr>';
      }).join('') + '<tr><th></th><th>Total</th><th>' + tA + '</th><th></th><th>' + brl(tV) + '</th></tr></tbody></table>';
    }
    function pagamento(num, ini){
      ini = ini || 1; var q = function(k){ return num + '.' + (ini + k) + '. '; };
      if (!tot) return '<p>' + q(0) + 'Este instrumento não gera valores a pagar.</p>';
      var parc = '';
      if (d.primeira_em) parc = (nP === 1 ? ' em parcela única, com vencimento em ' + dataBr(d.primeira_em) : ' em <b>' + nP + ' (' + ext(nP).replace(/ reais?$/, '') + ') parcelas mensais</b>' + parcTxt(tot, nP) +
        ', a primeira com vencimento em ' + dataBr(d.primeira_em) + ' e as demais no mesmo dia dos meses seguintes');
      return '<p>' + q(0) + 'O valor total deste instrumento é de ' + vx(tot) + (Number(d.desconto) ? ', já considerado o desconto de ' + brl(d.desconto) + (d.desconto_motivo ? ' (' + esc(d.desconto_motivo) + ')' : '') : '') + ', pago' + parc + '.</p>' +
        '<p>' + q(1) + 'Os pagamentos serão feitos exclusivamente por <b>PIX</b>, tendo como chave o CNPJ da ATHOS: ' + B(A.pix || A.cnpj) + ', em conta de titularidade de ' + Q(A.razao) + '. A ATHOS não reconhecerá pagamentos feitos a terceiros ou por outras chaves.</p>' +
        '<p>' + q(2) + 'A ATHOS emitirá nota fiscal de cada pagamento recebido.</p>';
    }
    var T = '';
    if (d.tipo === 'contrato_controle' || d.tipo === 'contrato_hotel') {
      var rede_ = d.tipo === 'contrato_controle';
      var titulo = 'CONTRATO DE LICENÇA DE USO DE SOFTWARE E PRESTAÇÃO DE SERVIÇOS · SISTEMA PRUMO';
      var tabela = '<table><thead><tr><th>Item</th><th>Valor</th></tr></thead><tbody>' + d.itens.map(function(i){
        return '<tr><td>' + esc(i.tipo === 'hotel' ? 'Licença e implantação do Prumo Hotel · ' + i.nome + ' (' + i.aptos + ' aptos)' : i.descricao) + '</td><td>' + brl(i.valor) + '</td></tr>'; }).join('') +
        (Number(d.desconto) ? '<tr><td>Desconto' + (d.desconto_motivo ? ' (' + esc(d.desconto_motivo) + ')' : '') + '</td><td>- ' + brl(d.desconto) + '</td></tr>' : '') +
        '<tr><th>Total</th><th>' + brl(tot) + '</th></tr></tbody></table>';
      T = '<h1>' + titulo + '</h1><p class="c"><b>Contrato nº ' + esc(numero) + '</b></p><h2>Partes</h2>' + partes +
        '<p>As partes têm entre si justo e contratado o presente Contrato, que se regerá pelas cláusulas a seguir, pela Lei nº 9.609/1998 (Lei do Software), pela Lei nº 13.709/2018 (LGPD) e pelo Código Civil.</p>' +
        '<h2>Cláusula 1 · Definições</h2><p>1.1. Para os fins deste Contrato, considera-se: a) <b>Sistema Prumo:</b> conjunto de software de gestão de manutenção hoteleira de titularidade da ATHOS, composto por Prumo Controle, Prumo Hotel e Prumo App; b) <b>Prumo Controle:</b> painel de gestão da rede, que consolida as informações de manutenção de todos os hotéis licenciados; c) <b>Prumo Hotel:</b> sistema de manutenção de cada hotel licenciado; d) <b>Prumo App:</b> aplicativo para dispositivos Android, distribuído pela Google Play; e) <b>Hotel Licenciado:</b> cada unidade hoteleira incluída neste Contrato ou por Termo Aditivo; f) <b>Infraestrutura da CONTRATANTE:</b> contas de banco de dados (Supabase) e de armazenamento de arquivos (Google Drive) de titularidade da CONTRATANTE, onde ficam os dados gerados pelo uso do Sistema; g) <b>Conta de Suporte:</b> acesso da ATHOS destinado a suporte, manutenção e monitoramento; h) <b>Central Prumo:</b> ambiente de gestão da ATHOS ao qual a Infraestrutura da CONTRATANTE fica vinculada para fins de suporte e monitoramento.</p>' +
        '<h2>Cláusula 2 · Objeto</h2><p>2.1. Constitui objeto deste Contrato a concessão, pela ATHOS à CONTRATANTE, de <b>licença de uso</b> do Sistema Prumo, na modalidade <b>' + (rede_ ? 'Prumo Controle' : 'Prumo Hotel') + '</b>, bem como os serviços de implantação, treinamento e suporte descritos neste instrumento.</p>' +
        '<p>2.2. Integram a contratação inicial' + (rede_ ? ' 1 (uma) licença do Prumo Controle para a rede CONTRATANTE e' : '') + ' as licenças do Prumo Hotel dos Hotéis Licenciados abaixo, com acesso ao Prumo App para os usuários cadastrados:</p>' + tabHoteis(H) +
        '<p>2.3. A quantidade de apartamentos indicada para cada Hotel Licenciado é a contratada. O cadastro de apartamentos acima dessa quantidade depende de Termo Aditivo.</p>' +
        '<p>2.4. A licença é <b>não exclusiva, intransferível, não sublicenciável e por prazo indeterminado</b>, condicionada à quitação integral dos valores previstos e ao cumprimento das cláusulas deste Contrato.</p>' +
        '<p>2.5. Este Contrato <b>não implica venda, cessão ou transferência</b> do código-fonte, da estrutura do banco de dados ou de qualquer direito de propriedade intelectual sobre o Sistema Prumo.</p>' +
        '<h2>Cláusula 3 · Propriedade intelectual</h2><p>3.1. O Sistema Prumo, incluindo código-fonte, HTML, layout, estrutura de banco de dados, funções, conectores, documentação, marca e identidade visual, é de titularidade exclusiva da ATHOS.</p>' +
        '<p>3.2. O código do Sistema permanece hospedado e sob controle exclusivo da ATHOS e é disponibilizado à CONTRATANTE pelo endereço ' + esc(caminho) + ' e pelo Prumo App.</p>' +
        '<p>3.3. A aplicação de logotipo, cores e demais elementos de marca da CONTRATANTE no Sistema não transfere à CONTRATANTE qualquer direito sobre o Sistema.</p>' +
        '<p>3.4. Funcionalidades desenvolvidas a pedido da CONTRATANTE, ainda que pagas por ela, integram o Sistema Prumo e pertencem à ATHOS, que poderá incorporá-las ao produto, sem uso de dados ou informações confidenciais da CONTRATANTE.</p>' +
        '<p>3.5. É vedado à CONTRATANTE: a) copiar, reproduzir, modificar, adaptar, descompilar ou realizar engenharia reversa do Sistema; b) revender, sublicenciar, ceder, emprestar ou disponibilizar o Sistema a terceiros; c) utilizar o Sistema, no todo ou em parte, como base para outro software; d) remover ou ocultar referências à marca Prumo ou à ATHOS.</p>' +
        '<h2>Cláusula 4 · Dados e infraestrutura</h2><p>4.1. <b>Todos os dados gerados pelo uso do Sistema pertencem à CONTRATANTE</b> e ficam armazenados na Infraestrutura da CONTRATANTE.</p>' +
        '<p>4.2. A CONTRATANTE é responsável por manter ativas, regulares e dentro dos limites de seus planos as contas de Supabase e Google Drive utilizadas pelo Sistema. A ATHOS não responde por indisponibilidade ou perda de dados decorrente de suspensão, cancelamento, falta de pagamento ou excesso de limite dessas contas.</p>' +
        '<p>4.3. A ATHOS fará a configuração inicial da Infraestrutura da CONTRATANTE durante a implantação, em contas de titularidade da CONTRATANTE, nas quais será incluída como membro.</p>' +
        '<p>4.4. Para os fins da Lei nº 13.709/2018: a) a CONTRATANTE atua como <b>controladora</b> dos dados pessoais tratados no Sistema; b) a ATHOS atua como <b>operadora</b>, tratando dados pessoais exclusivamente para a prestação dos serviços deste Contrato e conforme as instruções da CONTRATANTE; c) a ATHOS adotará medidas razoáveis de segurança e comunicará à CONTRATANTE, em até 48 (quarenta e oito) horas de seu conhecimento, qualquer incidente que possa acarretar risco aos titulares; d) a ATHOS não utilizará, comercializará nem compartilhará os dados da CONTRATANTE com terceiros, salvo por obrigação legal ou ordem judicial.</p>' +
        '<h2>Cláusula 5 · Conta de suporte e monitoramento</h2><p>5.1. A CONTRATANTE declara ter ciência e autoriza a existência da Conta de Suporte da ATHOS enquanto vigorar este Contrato.</p>' +
        '<p>5.2. A CONTRATANTE autoriza a ATHOS a monitorar, pela Central Prumo: a) a integridade do Sistema, inclusive alterações em código, estrutura de banco de dados ou funções; b) a manutenção do vínculo entre a Infraestrutura da CONTRATANTE e a Central Prumo; c) indicadores agregados de uso, como quantidade de hotéis, apartamentos e chamados.</p>' +
        '<p>5.3. O monitoramento não envolve acesso ao conteúdo dos dados da CONTRATANTE para finalidade diversa do suporte técnico.</p>' +
        '<p>5.4. A ATHOS poderá divulgar, de forma agregada e sem identificar a CONTRATANTE, números de hotéis e apartamentos atendidos. A identificação da CONTRATANTE como cliente depende de autorização prévia e por escrito.</p>' +
        '<h2>Cláusula 6 · Obrigações da CONTRATANTE</h2><p>6.1. São obrigações da CONTRATANTE: a) efetuar os pagamentos nos prazos e condições deste Contrato; b) <b>não alterar</b> o HTML, as tabelas, as funções, os conectores ou qualquer elemento técnico do Sistema; c) <b>não remover</b> a Conta de Suporte nem desfazer o vínculo da Infraestrutura com a Central Prumo; d) manter as contas de Supabase e Google Drive ativas e regulares; e) indicar um responsável operacional' + (cl.responsavel ? ' (' + esc(cl.responsavel) + ')' : '') + '; f) manter em sigilo logins, senhas e códigos de acesso; g) solicitar exclusivamente à ATHOS a inclusão ou a exclusão de hotéis e o aumento de apartamentos contratados, sempre por Termo Aditivo; h) fornecer as informações necessárias à implantação.</p>' +
        '<h2>Cláusula 7 · Obrigações da ATHOS</h2><p>7.1. São obrigações da ATHOS: a) implantar o Sistema nos prazos acordados; b) realizar o treinamento inicial; c) prestar suporte técnico; d) corrigir defeitos do Sistema; e) manter sigilo sobre as informações da CONTRATANTE; f) emitir nota fiscal de cada pagamento recebido.</p>' +
        '<h2>Cláusula 8 · Preço e forma de pagamento</h2><p>8.1. Pela contratação inicial, a CONTRATANTE pagará à ATHOS os valores abaixo:</p>' + tabela + pagamento(8, 2) +
        '<p>8.5. <b>Não há mensalidade</b> nem cobrança periódica por apartamento ou por usuário.</p><p>8.6. A implantação terá início após a confirmação do pagamento da 1ª parcela.</p>' +
        '<p>8.7. Não estão incluídos e serão cobrados à parte, mediante orçamento aprovado: a) novos hotéis e aumento de apartamentos contratados, por Termo Aditivo; b) funcionalidades específicas e personalizações; c) treinamentos adicionais; d) correção de problemas causados por alteração indevida; e) migração de dados de outros sistemas; f) suporte após o período da Cláusula 10.</p>' +
        '<p>8.8. Tabela de referência, reajustada anualmente pelo IPCA: ' + (!rede_ && r.categoria === 'pousada' ? 'pousada até ' + P.pousada_ate1 + ' apartamentos ' + brl(P.pousada_f1) + '; de ' + (Number(P.pousada_ate1) + 1) + ' a ' + P.pousada_ate2 + ' ' + brl(P.pousada_f2) + '; acima de ' + P.pousada_ate2 + ' ' + brl(P.pousada_f3) :
          'hotel até 80 apartamentos ' + brl(P[rede_ ? 'hotel_ate80' : 'prumo_hotel_ate80']) + '; de 81 a 200 ' + brl(P[rede_ ? 'hotel_81a200' : 'prumo_hotel_81a200']) + '; acima de 200 ' + brl(P[rede_ ? 'hotel_acima200' : 'prumo_hotel_acima200'])) + '; hora técnica ' + brl(P.hora) + '; reconexão do banco ou reativação de hotel ' + brl(P.reativacao) + '.</p>' +
        '<h2>Cláusula 9 · Implantação e treinamento</h2><p>9.1. A ATHOS concluirá a implantação em até <b>' + (P.implantacao_dias || 30) + ' dias</b> contados do pagamento da 1ª parcela, desde que a CONTRATANTE tenha fornecido as informações necessárias.</p>' +
        '<p>9.2. Considera-se entregue cada Hotel Licenciado quando o Prumo Hotel estiver acessível em seu endereço, os usuários iniciais estiverem cadastrados, o acesso pelo Prumo App estiver funcionando e o treinamento estiver realizado.</p>' +
        '<p>9.3. Está incluído treinamento de até ' + (P.treino_rede_h || 4) + ' horas para os gestores' + (rede_ ? ' da rede' : '') + ' e de até ' + (P.treino_hotel_h || 2) + ' horas por Hotel Licenciado para as equipes, presencialmente na Serra Gaúcha ou on-line. Fora da Serra Gaúcha, deslocamento e hospedagem correm por conta da CONTRATANTE.</p>' +
        '<h2>Cláusula 10 · Suporte e correções</h2><p>10.1. Está incluído suporte técnico por <b>' + (P.suporte_meses || 12) + ' meses</b> contados da entrega do primeiro Hotel Licenciado, pelo e-mail ' + esc(A.email || 'prumo@athosadm.com.br') + ', em dias úteis, das 9h às 18h.</p>' +
        '<p>10.2. Prazos de primeira resposta: a) urgente (Sistema fora do ar ou impossibilidade de abrir chamados): até 4 horas úteis; b) normal: até 2 dias úteis.</p>' +
        '<p>10.3. Defeitos do Sistema-padrão serão corrigidos sem custo enquanto este Contrato estiver vigente. Após o período do item 10.1, suporte de uso, ajustes e dúvidas serão cobrados por hora técnica.</p>' +
        '<p>10.4. Melhorias e novas funcionalidades do Sistema-padrão poderão ser disponibilizadas a critério da ATHOS. Manutenções programadas serão avisadas com 48 horas de antecedência, salvo correção emergencial.</p>' +
        '<h2>Cláusula 11 · Limitação de responsabilidade</h2><p>11.1. A ATHOS não se responsabiliza por: a) falhas ou indisponibilidades de serviços de terceiros, como Supabase, Google, Cloudflare e Google Play; b) falhas de internet, rede interna ou equipamentos da CONTRATANTE; c) perda de dados decorrente de ato da CONTRATANTE, de seus usuários ou da situação de suas contas; d) decisões tomadas pela CONTRATANTE com base nas informações do Sistema; e) lucros cessantes ou danos indiretos.</p>' +
        '<p>11.2. A responsabilidade total da ATHOS fica limitada ao valor efetivamente pago pela CONTRATANTE nos 12 meses anteriores ao fato.</p>' +
        '<h2>Cláusula 12 · Inadimplemento</h2><p>12.1. O atraso no pagamento sujeitará a CONTRATANTE a multa de 2% sobre o valor em atraso, juros de mora de 1% ao mês <i>pro rata die</i> e correção pelo IPCA.</p>' +
        '<p>12.2. Com 15 dias de atraso, a ATHOS notificará a CONTRATANTE por e-mail; com 30 dias, poderá suspender o acesso ao Sistema até a regularização, permanecendo os dados íntegros na Infraestrutura da CONTRATANTE; com 60 dias, poderá rescindir o Contrato, vencendo antecipadamente as parcelas restantes.</p>' +
        '<p>12.3. A licença de uso só se torna definitiva com a quitação integral.</p>' +
        '<h2>Cláusula 13 · Infrações contratuais</h2><p>13.1. Se a CONTRATANTE, seus usuários ou terceiros por ela autorizados alterarem o Sistema, removerem a Conta de Suporte ou desfizerem o vínculo com a Central Prumo: a) a ATHOS notificará a CONTRATANTE, que terá 5 dias úteis para regularizar; b) até a regularização, ficam suspensos o suporte e a garantia de funcionamento; c) o restabelecimento será cobrado por hora técnica ou pela taxa de reconexão; d) sem regularização no prazo, a ATHOS poderá rescindir por justa causa e aplicar multa de <b>' + (P.multa_alteracao || 20) + '%</b> sobre o valor total da contratação.</p>' +
        '<p>13.2. A violação da Cláusula 3.5 implicará rescisão imediata, multa de 100% do valor total da contratação, incluídos os Termos Aditivos, <b>sem prejuízo de indenização suplementar</b>, nos termos do art. 416, parágrafo único, do Código Civil, e a obrigação de cessar o uso e eliminar todas as cópias do Sistema.</p>' +
        '<p>13.3. A violação do dever de confidencialidade por qualquer das partes sujeitará a infratora a multa de ' + brl(P.multa_confid || 10000) + ' por ocorrência, sem prejuízo de perdas e danos.</p>' +
        '<h2>Cláusula 14 · Vigência e rescisão</h2><p>14.1. Este Contrato vigora por prazo indeterminado a partir de sua assinatura.</p><p>14.2. A CONTRATANTE poderá rescindir sem justa causa com aviso prévio de 30 dias, sem devolução de valores pagos; havendo parcelas em aberto, vencem antecipadamente.</p>' +
        '<p>14.3. A ATHOS poderá rescindir sem justa causa com aviso prévio de 90 dias, garantida a exportação gratuita dos dados.</p><p>14.4. Cabe rescisão imediata por justa causa em caso de infração da Cláusula 13, falência, recuperação judicial ou uso ilícito do Sistema.</p>' +
        '<p>14.5. Na rescisão, o acesso ao Sistema será encerrado, os dados permanecem com a CONTRATANTE em sua Infraestrutura, a ATHOS removerá a Conta de Suporte e o vínculo com a Central Prumo e, a pedido, exportará os dados em formato aberto, cobrado por hora técnica, salvo no caso do item 14.3.</p>' +
        '<p>14.6. Hotel Licenciado poderá ser excluído por Termo Aditivo, sem reembolso; a reinclusão será cobrada pela taxa de reativação.</p>' +
        '<h2>Cláusula 15 · Confidencialidade</h2><p>15.1. As partes manterão sigilo sobre as informações técnicas, comerciais e operacionais a que tiverem acesso, inclusive sobre a estrutura do Sistema Prumo, durante a vigência e por 5 anos após o término.</p>' +
        '<h2>Cláusula 16 · Disposições gerais</h2><p>16.1. A inclusão de hotéis e o aumento de apartamentos contratados serão feitos por Termo Aditivo numerado sequencialmente, ao qual se aplicam todas as cláusulas deste Contrato.</p>' +
        '<p>16.2. As comunicações serão válidas quando feitas por escrito, inclusive por e-mail: ATHOS, ' + esc(A.email || 'prumo@athosadm.com.br') + '; CONTRATANTE, ' + Q(cl.email) + '.</p>' +
        '<p>16.3. A tolerância quanto ao descumprimento de cláusula não implica renúncia ou novação. Este Contrato não cria vínculo empregatício, societário ou de representação.</p>' +
        '<p>16.4. As partes reconhecem a validade da assinatura eletrônica deste instrumento, nos termos da MP nº 2.200-2/2001 e da Lei nº 14.063/2020.</p>' +
        '<p>16.5. Fica eleito o foro da Comarca de <b>' + esc(A.foro || 'Canela/RS') + '</b>, com renúncia a qualquer outro, por mais privilegiado que seja.</p>' +
        '<p>E, por estarem justas e contratadas, as partes assinam o presente instrumento.</p>' + assin + testem;
    } else {
      var nomes = { aditivo_inclusao: 'Inclusão de Hotéis Licenciados', aditivo_conversao: 'Conversão para Prumo Controle', aditivo_exclusao: 'Exclusão de Hotel Licenciado', aditivo_servicos: 'Serviços Extras' };
      T = '<h1>TERMO ADITIVO Nº ' + esc(String(numero).split('-A')[1] || '[ ]') + ' AO CONTRATO ' + esc(pai ? pai.numero : '[ ]') + '</h1><p class="c"><b>' + nomes[d.tipo] + ' · ' + esc(numero) + '</b></p>' +
        '<p>Pelo presente Termo Aditivo, ' + B(A.razao) + ' (ATHOS) e ' + B(cl.razao) + ' (CONTRATANTE), já qualificadas no Contrato de Licença de Uso de Software e Prestação de Serviços · Sistema Prumo nº ' + esc(pai ? pai.numero : '[ ]') + ', ajustam o seguinte:</p>';
      if (d.tipo === 'aditivo_inclusao') {
        T += '<h2>Cláusula 1 · Hotéis incluídos</h2><p>1.1. Ficam incluídos no Contrato, como Hotéis Licenciados, com a quantidade de apartamentos contratada indicada:</p>' + tabHoteis(H) +
          '<p>1.2. Cada Hotel Licenciado terá acesso ao Prumo Hotel padrão e ao Prumo App e utilizará a Infraestrutura (Supabase e Google Drive) da CONTRATANTE.</p>' +
          '<h2>Cláusula 2 · Preço e pagamento</h2>' + pagamento(2);
      } else if (d.tipo === 'aditivo_conversao') {
        T += '<h2>Cláusula 1 · Objeto</h2><p>1.1. A licença da CONTRATANTE passa da modalidade Prumo Hotel para a modalidade <b>Prumo Controle</b>, com o painel de gestão da rede. O hotel já licenciado passa a ser Hotel Licenciado da rede, sem nova cobrança pela sua licença.</p>' +
          (H.length ? '<p>1.2. Ficam também incluídos como Hotéis Licenciados:</p>' + tabHoteis(H) : '') +
          '<p>1.' + (H.length ? 3 : 2) + '. O endereço de acesso da rede passa a ser ' + esc(caminho) + ', e cada hotel terá endereço próprio dentro dele.</p>' +
          '<h2>Cláusula 2 · Preço e pagamento</h2><p>2.0. Valor da conversão: ' + brl(ctrl ? ctrl.valor : 0) + (Number(d.desconto) ? ', com desconto de ' + brl(d.desconto) + (d.desconto_motivo ? ' (' + esc(d.desconto_motivo) + ')' : '') : '') + '.</p>' + pagamento(2);
      } else if (d.tipo === 'aditivo_exclusao') {
        var x = d.itens[0] || {};
        T += '<h2>Cláusula 1 · Hotel excluído</h2><p>1.1. Fica excluído do Contrato o Hotel Licenciado <b>' + Q(x.nome) + '</b> (' + Q(x.slug) + '), com retirada do acesso em ' + dataBr(x.data) + '.</p>' +
          '<h2>Cláusula 2 · Dados</h2><p>2.1. Na data da retirada, o hotel sai do menu e do Prumo Controle. Os dados do hotel permanecem na Infraestrutura da CONTRATANTE, de sua titularidade.</p>' +
          '<p>2.2. A pedido da CONTRATANTE, a ATHOS exportará os dados do hotel em formato aberto, cobrado por hora técnica.</p>' +
          '<h2>Cláusula 3 · Valores</h2><p>3.1. A exclusão não gera devolução de valores pagos pela licença e pela implantação deste hotel. A reinclusão futura será cobrada pela taxa de reativação.</p>' + (tot ? pagamento(3, 2) : '');
      } else {
        T += '<h2>Cláusula 1 · Serviços contratados</h2><table><thead><tr><th>#</th><th>Serviço</th><th>Valor</th></tr></thead><tbody>' + d.itens.map(function(i, k){
            return '<tr><td>' + (k + 1) + '</td><td>' + esc(i.descricao) + '</td><td>' + brl(i.valor) + '</td></tr>'; }).join('') + '</tbody></table>' +
          '<p>1.2. Funcionalidades desenvolvidas integram o Sistema Prumo e pertencem à ATHOS, nos termos da Cláusula 3.4 do Contrato.</p>' +
          '<h2>Cláusula 2 · Preço e pagamento</h2>' + pagamento(2);
      }
      T += '<h2>Ratificação</h2><p>Permanecem inalteradas e aplicam-se integralmente a este Termo Aditivo todas as demais cláusulas do Contrato.</p>' + assin + testem;
    }
    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(numero) + '</title>' + cab + '</head><body>' + T + '</body></html>';
  }

  /* ---------- abrir, status, parcelas ---------- */
  window.ctAbrir = async function(id){
    var c = contrato(id); if (!c) return;
    var r = rede(c.rede_id), s = SIT[c.status] || [c.status, 'off'], ps = parcelasDe(id), h = hojeIso();
    modal(c.numero + ' · ' + (r.nome || ''), '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><span class="pill ' + s[1] + '">' + s[0] + '</span><span>' + esc(TIPOS[c.tipo]) + '</span><b style="margin-left:auto">' + brl(c.total) + '</b></div>' +
      (c.assinado_link ? '<p style="font-size:13px"><a href="' + esc(c.assinado_link) + '" target="_blank" rel="noopener">Documento assinado</a></p>' : '') +
      '<div class="barra-acoes" style="justify-content:flex-start;flex-wrap:wrap;margin:0 0 12px">' +
        '<button class="btn sm" onclick="ctVer(\'' + id + '\',\'ver\')"><i class="ti ti-eye" aria-hidden="true"></i> Ver</button>' +
        '<button class="btn sm" onclick="ctVer(\'' + id + '\',\'pdf\')"><i class="ti ti-printer" aria-hidden="true"></i> Imprimir / PDF</button>' +
        '<button class="btn sm" onclick="ctVer(\'' + id + '\',\'word\')"><i class="ti ti-file-word" aria-hidden="true"></i> Word</button>' +
        (c.status === 'rascunho' ? '<button class="btn sm" onclick="fecharModal();ctForm(\'' + id + '\')"><i class="ti ti-pencil" aria-hidden="true"></i> Editar</button>' +
          '<button class="btn sm" onclick="ctStatus(\'' + id + '\',\'enviado\')">Marcar como enviado</button>' +
          '<button class="btn sm del" onclick="ctExcluir(\'' + id + '\')">Excluir rascunho</button>' : '') +
        (c.status === 'enviado' ? '<button class="btn sm pri" onclick="ctAssinar(\'' + id + '\')">Marcar como assinado</button><button class="btn sm" onclick="ctStatus(\'' + id + '\',\'rascunho\')">Voltar a rascunho</button><button class="btn sm del" onclick="ctStatus(\'' + id + '\',\'cancelado\')">Cancelar</button>' : '') +
        (c.status === 'assinado' && !r.ultima_leitura && r.status !== 'encerrada' ? '<button class="btn sm pri" onclick="fxAr(\'' + c.rede_id + '\')"><i class="ti ti-rocket" aria-hidden="true"></i> Colocar no ar</button>' : '') +
        (r.slug ? '<button class="btn sm" onclick="fecharModal();ir(\'cliente\',\'' + esc(r.slug) + '\')">Ficha do cliente</button>' : '') +
        (c.status === 'assinado' ? '<button class="btn sm" onclick="ctStatus(\'' + id + '\',\'encerrado\')">Encerrar</button>' : '') +
      '</div>' +
      (ps.length ? '<div class="tbl-wrap"><table><thead><tr><th>Parcela</th><th>Vencimento</th><th class="n">Valor</th><th>Situação</th><th></th></tr></thead><tbody>' + ps.map(function(p){
        var atr = !p.paga_em && p.vencimento < h && (c.status === 'enviado' || c.status === 'assinado'), dias = atr ? Math.round((new Date(h) - new Date(p.vencimento)) / 86400000) : 0;
        return '<tr><td>' + p.n + 'ª</td><td>' + dataBr(p.vencimento) + '</td><td class="n">' + brl(p.valor) + '</td><td>' +
          (p.paga_em ? '<span class="pill ok">Paga em ' + dataBr(p.paga_em) + '</span>' : atr ? '<span class="pill" style="background:var(--urg-bg);color:var(--urg)">Atrasada ' + dias + (dias === 1 ? ' dia' : ' dias') + '</span>' : '<span class="pill teste">A vencer</span>') + '</td>' +
          '<td style="text-align:right">' + (p.paga_em ? '<button class="btn sm" onclick="ctPagar(\'' + p.id + '\',\'' + id + '\',true)">Desfazer</button>' : (c.status === 'enviado' || c.status === 'assinado' ? '<button class="btn sm" onclick="ctPagar(\'' + p.id + '\',\'' + id + '\')">Marcar paga</button>' : '')) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="vazio">Sem parcelas.</div>') +
      '<p style="font-size:12px;color:var(--mut);margin-top:12px">Ao marcar como assinado, o cliente fica Ativo e os hotéis e apartamentos do documento passam a valer no cadastro dele. Modelo de texto versão ' + (c.modelo_versao || 1) + '. Não substitui a revisão por um advogado.</p>');
  };
  window.ctVer = async function(id, modo){
    var c = contrato(id);
    try {
      var html = await rpc('prumo_contrato_texto', { p_token: S.tk, p_id: id });
      if (!html) { toast('Documento sem texto.'); return; }
      if (modo === 'word') {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\ufeff' + html], { type: 'application/msword' }));
        a.download = c.numero + '.doc'; document.body.appendChild(a); a.click(); a.remove(); return;
      }
      var w = window.open('', '_blank');
      if (!w) { toast('O navegador bloqueou a janela. Permita janelas para este site.'); return; }
      w.document.open(); w.document.write(html); w.document.close();
      if (modo === 'pdf') setTimeout(function(){ try { w.focus(); w.print(); } catch (e) {} }, 400);
    } catch (e) { toast(msgErro(e)); }
  };
  window.ctStatus = async function(id, st){
    var nomes = { enviado: 'marcar como enviado', rascunho: 'voltar a rascunho', cancelado: 'cancelar este documento', encerrado: 'encerrar este documento' };
    if ((st === 'cancelado' || st === 'encerrado') && !confirmar('Confirma ' + nomes[st] + '?')) return;
    try { await rpc('prumo_contrato_status', { p_token: S.tk, p_id: id, p_status: st, p_link: null }); await carregarCt(); ctAbrir(id); toast('Situação atualizada.'); }
    catch (e) { toast(msgErro(e)); }
  };
  window.ctAssinar = function(id){
    modal('Marcar como assinado', '<form class="form" id="f-as">' + campo('as-link', 'Link do documento assinado (opcional)', '', 'url', { full: true, dica: 'Ex.: o PDF assinado no Google Drive da Athos ou o link do serviço de assinatura.' }) +
      '<div class="full" id="as-msg"></div><div class="full barra-acoes"><button type="button" class="btn" onclick="ctAbrir(\'' + id + '\')">Voltar</button><button class="btn pri" type="submit">Confirmar assinatura</button></div></form>');
    $('f-as').addEventListener('submit', async function(ev){
      ev.preventDefault();
      try { await rpc('prumo_contrato_status', { p_token: S.tk, p_id: id, p_status: 'assinado', p_link: $('as-link').value.trim() }); await carregarCt(); ctAbrir(id); toast('Assinado. O cadastro do cliente foi atualizado.'); }
      catch (e) { $('as-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
    });
  };
  window.ctPagar = async function(pid, cid, desfazer){
    async function grava(data){ try { await rpc('prumo_parcela_pagar', { p_token: S.tk, p_id: pid, p_data: data }); await carregarCt(); ctAbrir(cid); } catch (e) { toast(msgErro(e)); } }
    if (desfazer) return grava(null);
    modal('Registrar pagamento', '<form class="form" id="f-pg">' + campo('pg-d', 'Data do pagamento', hojeIso(), 'date', { attrs: 'required max="' + hojeIso() + '"' }) + '<div class="full barra-acoes"><button type="button" class="btn" onclick="ctAbrir(\'' + cid + '\')">Voltar</button><button class="btn pri" type="submit">Marcar como paga</button></div></form>');
    $('f-pg').addEventListener('submit', function(ev){ ev.preventDefault(); grava($('pg-d').value); });
  };
  window.ctExcluir = async function(id){
    if (!confirmar('Excluir este rascunho? Não dá para desfazer.')) return;
    try { await rpc('prumo_contrato_excluir', { p_token: S.tk, p_id: id }); fecharModal(); await carregarCt(); toast('Rascunho excluído.'); }
    catch (e) { toast(msgErro(e)); }
  };
})();
