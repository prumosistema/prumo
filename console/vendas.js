/* Prumo Console: contatos e propostas, ligados a demonstracao, contrato e cliente.
   Precos: tabela unica, a mesma do contrato (Ajustes). */
(function(){
  var PE = null, tSim = null;
  var MOD = { controle: 'Rede (Prumo Controle)', hotel: 'Hotel independente', pousada: 'Pousada' };
  var PST = { rascunho: ['teste', 'Rascunho'], enviada: ['warn', 'Enviada'], aceita: ['ok', 'Aceita'], recusada: ['off', 'Recusada'] };
  var LST = { novo: ['teste', 'Novo'], contatado: ['warn', 'Contatado'], proposta: ['warn', 'Proposta'], fechado: ['ok', 'Fechado'], descartado: ['off', 'Descartado'] };
  function L(){ return S.a.leads || []; }
  function P(){ return S.a.propostas || []; }
  function lead(id){ return L().filter(function(l){ return l.id === id; })[0]; }
  function prop(id){ return P().filter(function(p){ return p.id === id; })[0]; }
  function propDoLead(id){ return P().filter(function(p){ return p.lead_id === id; })[0]; }
  function demoDoLead(id){ var m = S.a.demo_leads || {}; return ((S.a.demos || {}).lista || []).filter(function(d){ return m[d.id] === id; })[0]; }
  function propNome(p){ return p.empresa || p.cliente || 'Sem nome'; }
  function total(p){ return Number(p.valores && p.valores.total || 0); }
  function aptos(p){ return (p.hoteis || []).reduce(function(s, h){ return s + (+h.aptos || 0); }, 0); }
  window.propNome = propNome; window.fxProp = prop; window.fxPropDoLead = propDoLead; window.PST = PST;
  function opcoes(m, v){ return Object.keys(m).map(function(k){ return '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + esc(Array.isArray(m[k]) ? m[k][1] : m[k]) + '</option>'; }).join(''); }
  function zap(f){ var d = String(f || '').replace(/\D/g, ''); if (d.length < 10) return ''; return 'https://wa.me/' + (d.length <= 11 ? '55' + d : d); }
  function gmail(para, assunto, corpo){ window.open('https://mail.google.com/mail/?view=cm&fs=1' + (para ? '&to=' + encodeURIComponent(para) : '') + '&su=' + encodeURIComponent(assunto) + '&body=' + encodeURIComponent(corpo), '_blank', 'noopener'); }
  window.fxGmail = gmail;

  /* ---------- contatos ---------- */
  VISTAS.leads = function(){
    return '<div class="topo"><div><h1>Contatos</h1><p>Quem escreveu pelo site ou pediu demonstração. Cada contato segue até virar cliente.</p></div></div><section class="painel">' +
      (L().length ? '<div class="tbl-wrap"><table><thead><tr><th>Contato</th><th>Como falar</th><th>Demonstração</th><th>Proposta</th><th>Situação</th><th></th></tr></thead><tbody>' +
      L().map(function(l){
        var d = demoDoLead(l.id), p = propDoLead(l.id), z = zap(l.fone), r = p && p.rede_id ? redePorId(p.rede_id) : null;
        return '<tr><td><b>' + esc(l.nome) + '</b><div class="sync">' + esc([l.empresa, l.hoteis > 1 ? n(l.hoteis) + ' hotéis' : '', l.aptos ? n(l.aptos) + ' aptos' : ''].filter(Boolean).join(' · ')) + '</div><div class="sync">' + dt(l.em) + '</div></td>' +
          '<td>' + (l.email ? '<a href="mailto:' + esc(l.email) + '">' + esc(l.email) + '</a><br>' : '') + (z ? '<a href="' + z + '" target="_blank" rel="noopener">WhatsApp ' + esc(l.fone) + '</a>' : esc(l.fone || '')) + '</td>' +
          '<td>' + (d ? '<a href="#demos">' + esc(d.numero) + '</a><div class="sync">' + (d.usos ? 'entrou ' + n(d.usos) + (d.usos === 1 ? ' vez' : ' vezes') : 'ainda não entrou') + '</div>' : '—') + '</td>' +
          '<td>' + (p ? '<button class="lk" onclick="propostaForm(' + p.id + ')">' + brl(total(p)) + '</button><div class="sync">' + esc(PST[p.status][1]) + '</div>' : '—') + '</td>' +
          '<td>' + (r ? '<a href="#cliente/' + esc(r.slug) + '">Cliente: ' + esc(r.nome) + '</a>' : '<select aria-label="Situação do contato" onchange="leadStatus(' + l.id + ',this.value)">' + opcoes(LST, l.status) + '</select>') + '</td>' +
          '<td style="text-align:right"><button class="btn sm" onclick="fxContato(' + l.id + ')">Abrir</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="vazio">Nenhum contato ainda. Os formulários do site caem aqui.</div>') + '</section>';
  };
  window.leadStatus = async function(id, v){
    try { await rpc('prumo_lead_status', { p_token: S.tk, p_id: id, p_status: v, p_obs: (lead(id) || {}).obs || null }); await recarregar(); toast('Situação salva.'); } catch (e) { toast(msgErro(e)); }
  };
  window.fxContato = function(id){
    var l = lead(id), d = demoDoLead(id), p = propDoLead(id), z = zap(l.fone);
    modal(l.nome + (l.empresa ? ' · ' + l.empresa : ''),
      '<p class="mut">' + esc([l.email, l.fone].filter(Boolean).join(' · ')) + ' · chegou em ' + dt(l.em) + '</p>' + (l.mensagem ? '<div class="caixa">' + esc(l.mensagem) + '</div>' : '') +
      '<div class="campo" style="margin-top:14px"><label for="ld-obs">Anotações</label><textarea id="ld-obs">' + esc(l.obs || '') + '</textarea></div>' +
      '<div class="barra-acoes">' +
      (z ? '<a class="btn" href="' + z + '" target="_blank" rel="noopener"><i class="ti ti-brand-whatsapp" aria-hidden="true"></i> WhatsApp</a>' : '') +
      (l.email ? '<a class="btn" href="mailto:' + esc(l.email) + '"><i class="ti ti-mail" aria-hidden="true"></i> E-mail</a>' : '') +
      '<button class="btn" id="ld-demo"><i class="ti ti-player-play" aria-hidden="true"></i> ' + (d && !d.bloqueado && new Date(d.expira_em) > Date.now() ? 'Reenviar demonstração' : 'Liberar demonstração') + '</button>' +
      '<button class="btn" id="ld-prop"><i class="ti ti-file-dollar" aria-hidden="true"></i> ' + (p ? 'Abrir proposta' : 'Montar proposta') + '</button>' +
      '<button class="btn pri" id="ld-sal">Salvar</button></div>');
    $('ld-sal').onclick = async function(){
      try { await rpc('prumo_lead_status', { p_token: S.tk, p_id: id, p_status: l.status === 'novo' ? 'contatado' : l.status, p_obs: $('ld-obs').value }); fecharModal(); await recarregar(); toast('Contato salvo.'); } catch (e) { toast(msgErro(e)); }
    };
    $('ld-prop').onclick = function(){ if (p) propostaForm(p.id); else propostaForm(null, l); };
    $('ld-demo').onclick = async function(){
      this.disabled = true;
      try { var x = await rpc('prumo_demo_do_lead', { p_token: S.tk, p_lead: id, p_dias: 14 }); await recarregar(); dmEnviar(((S.a.demos || {}).lista || []).findIndex(function(y){ return y.id === x.id; })); }
      catch (e) { toast(msgErro(e)); this.disabled = false; }
    };
  };

  /* ---------- propostas ---------- */
  function acaoProp(p){
    if (p.status === 'rascunho') return ['Enviar', 'propEnviar(' + p.id + ')', 'pri'];
    if (p.status === 'enviada') return ['Aceita', 'propCliente(' + p.id + ')', 'pri'];
    if (p.status === 'aceita' && !p.rede_id) return ['Criar cliente', 'propCliente(' + p.id + ')', 'pri'];
    return null;
  }
  VISTAS.propostas = function(){
    var ab = P().filter(function(p){ return p.status === 'rascunho' || p.status === 'enviada'; }), ac = P().filter(function(p){ return p.status === 'aceita'; });
    var soma = function(x){ return x.reduce(function(s, p){ return s + total(p); }, 0); };
    return '<div class="topo"><div><h1>Propostas</h1><p>Cada contato do site já chega com uma proposta calculada. Aceita, ela vira cliente e contrato sem digitar de novo.</p></div>' +
      '<div class="acoes"><button class="btn" onclick="ir(\'ajustes\')"><i class="ti ti-table" aria-hidden="true"></i> Tabela de preços</button><button class="btn pri" onclick="propostaForm()"><i class="ti ti-plus" aria-hidden="true"></i> Nova proposta</button></div></div>' +
      '<div class="kpis">' + kpi('Em aberto', n(ab.length), 'rascunho ou enviada') + kpi('Valor em aberto', brl(soma(ab))) + kpi('Aceitas', n(ac.length)) + kpi('Valor aceito', brl(soma(ac))) + '</div>' +
      '<section class="painel">' + (P().length ? '<div class="tbl-wrap"><table><thead><tr><th>Proposta</th><th>Para</th><th>Tipo</th><th class="n">Aptos</th><th class="n">Total</th><th>Situação</th><th></th></tr></thead><tbody>' +
      P().map(function(p){
        var a = acaoProp(p), r = p.rede_id ? redePorId(p.rede_id) : null, venc = p.validade && ateDias(p.validade) < 0 && p.status !== 'aceita' && p.status !== 'recusada';
        return '<tr><td><b>' + esc(p.numero) + '</b><div class="sync">' + dia(p.criada_em) + (p.validade ? ' · ' + (venc ? '<span class="urg">venceu ' : 'válida até ') + dia(p.validade) + (venc ? '</span>' : '') : '') + '</div></td>' +
          '<td><b>' + esc(propNome(p)) + '</b>' + (p.empresa && p.cliente ? '<div class="sync">' + esc(p.cliente) + '</div>' : '') + (r ? '<div class="sync"><a href="#cliente/' + esc(r.slug) + '">Abrir cliente</a></div>' : '') + '</td>' +
          '<td>' + esc((MOD[p.modalidade] || '—').replace(' (Prumo Controle)', '')) + '<div class="sync">' + (p.hoteis.length === 1 ? '1 unidade' : n(p.hoteis.length) + ' unidades') + (p.estimado ? ' · aptos estimados' : '') + '</div></td>' +
          '<td class="n">' + n(aptos(p)) + '</td><td class="n"><b>' + brl(total(p)) + '</b></td>' +
          '<td>' + (r ? '<span class="pill ok">Aceita</span>' : '<select aria-label="Situação da proposta" onchange="propStatus(' + p.id + ',this.value)">' + opcoes(PST, p.status) + '</select>') + '</td>' +
          '<td class="bts">' + (a ? '<button class="btn sm ' + a[2] + '" onclick="' + a[1] + '">' + a[0] + '</button> ' : '') + '<button class="btn sm" onclick="propostaForm(' + p.id + ')">Abrir</button> <button class="btn sm" onclick="propImprimir(' + p.id + ')" aria-label="Imprimir proposta"><i class="ti ti-printer" aria-hidden="true"></i></button>' +
          (r ? '' : ' <button class="btn sm del" onclick="propExcluir(' + p.id + ')" aria-label="Excluir proposta"><i class="ti ti-trash" aria-hidden="true"></i></button>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="vazio">Nenhuma proposta ainda.</div>') + '</section>';
  };
  window.propStatus = async function(id, v){
    if (v === 'aceita') { render(); propCliente(id); return; }
    try { await rpc('prumo_proposta_status', { p_token: S.tk, p_id: id, p_status: v }); await recarregar(); toast('Situação salva.'); } catch (e) { toast(msgErro(e)); }
  };
  window.propExcluir = async function(id){
    var p = prop(id); if (!confirmar('Excluir a proposta ' + p.numero + ' (' + propNome(p) + ')? Isso não pode ser desfeito.')) return;
    try { await rpc('prumo_proposta_excluir', { p_token: S.tk, p_id: id }); await recarregar(); toast('Proposta excluída.'); } catch (e) { toast(msgErro(e)); }
  };

  window.propostaForm = function(id, ld){
    var p = id ? JSON.parse(JSON.stringify(prop(id))) : { hoteis: [{ nome: '', aptos: '' }], desconto_pct: 0, modalidade: 'controle' };
    if (ld) { p.cliente = ld.nome; p.empresa = ld.empresa; p.email = ld.email; p.fone = ld.fone; p.lead_id = ld.id; p.modalidade = ld.hoteis > 1 ? 'controle' : /pousada/i.test(ld.empresa || '') ? 'pousada' : 'hotel'; p.hoteis = [{ nome: p.modalidade === 'controle' ? '' : ld.empresa || '', aptos: ld.aptos || '' }]; }
    PE = p; if (!PE.modalidade) PE.modalidade = PE.hoteis.length > 1 ? 'controle' : 'hotel';
    modal(id ? 'Proposta ' + p.numero : 'Nova proposta',
      (p.origem === 'auto' && p.status === 'rascunho' ? '<div class="aviso info"><i class="ti ti-robot" aria-hidden="true"></i><div>Calculada sozinha quando o contato chegou.' + (p.obs ? ' ' + esc(p.obs) : '') + '</div></div>' : '') +
      '<form class="form" id="f-prop">' + campo('p-cli', 'Contato', p.cliente) + campo('p-emp', 'Empresa, hotel ou rede', p.empresa) + campo('p-em', 'E-mail', p.email, 'email') + campo('p-fo', 'Telefone', p.fone, 'tel') +
      '<div class="campo full"><label for="p-mod">O que está comprando</label><select id="p-mod">' + opcoes(MOD, PE.modalidade) + '</select></div>' +
      '<div class="full" id="p-hs"></div>' +
      campo('p-desc', 'Desconto (%)', p.desconto_pct || 0, 'number', { attrs: 'min="0" max="100" step="0.5"' }) + campo('p-val', 'Válida até', p.validade || '', 'date') +
      '<div class="campo full"><label for="p-obs">Observações</label><textarea id="p-obs">' + esc(p.obs || '') + '</textarea></div>' +
      '<div class="full" id="p-calc"></div><div class="full" id="p-msg"></div>' +
      '<div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn" type="submit" data-d="salvar">Salvar</button><button class="btn pri" type="submit" data-d="enviar">Salvar e enviar</button></div></form>');
    linhas(); simular();
    $('p-mod').onchange = function(){ PE.modalidade = this.value; if (this.value !== 'controle') PE.hoteis = PE.hoteis.slice(0, 1); linhas(); simular(); };
    $('p-desc').oninput = simular;
    $('p-hs').addEventListener('input', function(e){ var k = +e.target.dataset.k; if (isNaN(k)) return; PE.hoteis[k][e.target.dataset.c] = e.target.value; simular(); });
    $('p-hs').addEventListener('click', function(e){ var b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === '+') PE.hoteis.push({ nome: '', aptos: '' }); else PE.hoteis.splice(+b.dataset.x, 1); linhas(); simular(); });
    $('f-prop').addEventListener('submit', async function(ev){
      ev.preventDefault(); var env = ev.submitter && ev.submitter.dataset.d === 'enviar', d = dados();
      if (d.hoteis.some(function(h){ return h.aptos < 1; })) { $('p-msg').innerHTML = '<div class="erro">Informe os apartamentos de cada unidade.</div>'; return; }
      try { var r = await rpc('prumo_proposta_salvar', { p_token: S.tk, d: d }); await recarregar(); if (env) propEnviar(r.id); else { fecharModal(); toast('Proposta salva.'); } }
      catch (e) { $('p-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
    });
  };
  function linhas(){
    var rede = PE.modalidade === 'controle';
    $('p-hs').innerHTML = PE.hoteis.map(function(h, k){
      return '<div class="lin"><input aria-label="Nome da unidade ' + (k + 1) + '" placeholder="' + (rede ? 'Hotel ' + (k + 1) : 'Nome') + '" value="' + esc(h.nome) + '" data-k="' + k + '" data-c="nome" style="flex:3">' +
        '<input aria-label="Apartamentos da unidade ' + (k + 1) + '" type="number" min="1" placeholder="aptos" value="' + esc(h.aptos) + '" data-k="' + k + '" data-c="aptos" style="width:100px">' +
        (PE.hoteis.length > 1 ? '<button type="button" class="btn sm del" data-x="' + k + '" aria-label="Tirar unidade ' + (k + 1) + '"><i class="ti ti-x" aria-hidden="true"></i></button>' : '') + '</div>';
    }).join('') + (rede ? '<button type="button" class="btn sm" data-x="+"><i class="ti ti-plus" aria-hidden="true"></i> Hotel</button>' : '');
  }
  function dados(){
    return { id: PE.id || '', lead_id: PE.lead_id || '', cliente: $('p-cli').value, empresa: $('p-emp').value, email: $('p-em').value, fone: $('p-fo').value, modalidade: PE.modalidade,
      hoteis: PE.hoteis.map(function(h, k){ return { nome: String(h.nome || '').trim() || (PE.modalidade === 'controle' ? 'Hotel ' + (k + 1) : $('p-emp').value.trim() || 'Hotel'), aptos: Math.max(0, parseInt(h.aptos, 10) || 0) }; }),
      desconto_pct: $('p-desc').value || 0, validade: $('p-val').value, obs: $('p-obs').value };
  }
  function simular(){ clearTimeout(tSim); tSim = setTimeout(async function(){
    if (!$('p-calc')) return;
    try { var v = await rpc('prumo_proposta_simular', { p_token: S.tk, d: dados() }); if ($('p-calc')) $('p-calc').innerHTML = resumo(v); }
    catch (e) { if ($('p-calc')) $('p-calc').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  }, 300); }
  function resumo(v){
    var lin = function(a, b, f){ return '<tr' + (f ? ' style="font-weight:700"' : '') + '><td>' + a + '</td><td class="n">' + b + '</td></tr>'; };
    return '<div class="caixa"><table><tbody>' + (v.controle ? lin('Prumo Controle (painel da rede)', brl(v.controle)) : '') +
      (v.itens || []).map(function(i){ return lin(esc(i.hotel) + ' <span class="mut">· ' + n(i.aptos) + ' aptos, ' + esc(i.faixa) + '</span>', brl(i.valor)); }).join('') +
      (v.desconto ? lin('Desconto de ' + String(v.desconto_pct).replace('.', ',') + '%', '− ' + brl(v.desconto)) : '') + lin('Total, pagamento único', brl(v.total), true) + '</tbody></table>' +
      '<p class="mut" style="margin:8px 12px 0">Sem mensalidade. Implantação, treinamento e ' + n(v.suporte_meses) + ' meses de suporte incluídos.</p></div>';
  }

  window.propEnviar = function(id){
    var p = prop(id), v = p.valores || {};
    var txt = 'Olá' + (p.cliente ? ', ' + p.cliente.split(' ')[0] : '') + '!\n\nSegue a proposta ' + p.numero + ' do sistema de manutenção Prumo para ' + propNome(p) + '.\n\n' +
      (v.controle ? 'Prumo Controle, o painel da rede: ' + brl(v.controle) + '\n' : '') + (v.itens || []).map(function(i){ return i.hotel + ' (' + i.aptos + ' apartamentos): ' + brl(i.valor); }).join('\n') +
      (v.desconto ? '\nDesconto: ' + brl(v.desconto) : '') + '\nTotal: ' + brl(v.total) + ', pagamento único, sem mensalidade.\n\n' +
      'Estão incluídos a implantação, o treinamento da equipe e ' + (v.suporte_meses || 12) + ' meses de suporte.' + (p.validade ? ' A proposta vale até ' + dia(p.validade) + '.' : '') +
      '\n\nSe estiver de acordo, é só responder este e-mail que eu preparo o contrato.\n\nAbraço,\nEquipe Prumo\nprumo@athosadm.com.br';
    modal('Enviar proposta ' + p.numero, campo('pe-para', 'Para', p.email, 'email') + '<div class="campo" style="margin-top:10px"><label for="pe-txt">Mensagem</label><textarea id="pe-txt" style="height:300px">' + esc(txt) + '</textarea></div>' +
      '<p class="mut">Para mandar o documento junto, abra a impressão, salve em PDF e anexe.</p>' +
      '<div class="barra-acoes"><button class="btn" onclick="propImprimir(' + id + ')"><i class="ti ti-printer" aria-hidden="true"></i> Abrir o PDF</button><button class="btn" id="pe-cp">Copiar</button><button class="btn pri" id="pe-gm"><i class="ti ti-brand-gmail" aria-hidden="true"></i> Abrir no Gmail</button></div>');
    async function marca(){ if (p.status === 'rascunho') { try { await rpc('prumo_proposta_status', { p_token: S.tk, p_id: id, p_status: 'enviada' }); await recarregar(); toast('Proposta marcada como enviada.'); } catch (e) { toast(msgErro(e)); } } }
    $('pe-cp').onclick = function(){ copiar($('pe-txt').value, 'Texto copiado.'); marca(); };
    $('pe-gm').onclick = function(){ gmail($('pe-para').value, 'Proposta Prumo ' + p.numero + ' · ' + propNome(p), $('pe-txt').value); marca(); fecharModal(); };
  };

  /* proposta aceita: cria o cliente e ja abre o contrato preenchido */
  window.propCliente = function(id){
    var p = prop(id), rede = p.modalidade === 'controle', nomeR = propNome(p);
    var hs = (p.hoteis || []).map(function(h){ return { nome: h.nome, aptos: h.aptos, slug: slugDe(h.nome) }; });
    modal('Proposta aceita · ' + p.numero, '<p class="mut">Confira os nomes: eles viram o endereço do sistema e não mudam depois. O contrato abre em seguida, já preenchido.</p>' +
      '<form class="form" id="f-pc">' + campo('pc-nome', rede ? 'Nome da rede' : 'Nome do hotel ou pousada', nomeR, 'text', { attrs: 'required minlength="4"' }) + campo('pc-slug', 'Endereço', slugDe(nomeR), 'text', { attrs: 'required pattern="[a-z0-9][a-z0-9-]{1,39}"', dica: 'athosadm.com.br/prumo/endereço/' }) +
      (rede ? '<div class="full"><div class="rot" style="margin-bottom:8px">Hotéis</div>' + hs.map(function(h, k){ return '<div class="lin"><input data-k="' + k + '" data-c="nome" value="' + esc(h.nome) + '" aria-label="Nome do hotel ' + (k + 1) + '" style="flex:3"><input data-k="' + k + '" data-c="slug" value="' + esc(h.slug) + '" aria-label="Endereço do hotel ' + (k + 1) + '" style="flex:2"><span class="mut" style="width:80px;text-align:right">' + n(h.aptos) + ' aptos</span></div>'; }).join('') + '</div>' : '') +
      '<div class="full" id="pc-msg"></div><div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" type="submit">Criar cliente e abrir contrato</button></div></form>');
    $('pc-nome').oninput = function(){ $('pc-slug').value = slugDe(this.value); };
    $('f-pc').addEventListener('input', function(e){ var k = e.target.dataset.k; if (k == null) return; hs[k][e.target.dataset.c] = e.target.value; if (e.target.dataset.c === 'nome') { hs[k].slug = slugDe(e.target.value); this.querySelector('[data-k="' + k + '"][data-c="slug"]').value = hs[k].slug; } });
    $('f-pc').addEventListener('submit', async function(ev){
      ev.preventDefault(); var b = ev.target.querySelector('.pri'); b.disabled = true;
      var nome = $('pc-nome').value.trim(), slug = $('pc-slug').value.trim(), H = rede ? hs : [{ nome: nome, slug: slug, aptos: hs[0].aptos }];
      try {
        var r = await rpc('prumo_proposta_cliente', { p_token: S.tk, p_id: id, d: { nome: nome, slug: slug, hoteis: H.map(function(h){ return { nome: h.nome, slug: h.slug, aptos: String(h.aptos) }; }) } });
        await carregar(); ir('cliente', slug); ctForm(null, { rede_id: r.rede, tipo: rede ? 'contrato_controle' : 'contrato_hotel', proposta: id });
      } catch (e) { $('pc-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; b.disabled = false; }
    });
  };

  window.propImprimir = function(id){
    var p = prop(id), v = p.valores || {}, w = window.open('', '_blank');
    if (!w) { toast('Libere pop-ups para imprimir.'); return; }
    var lin = function(a, b, c){ return '<tr' + (c ? ' class="' + c + '"' : '') + '><td>' + a + '</td><td class="n">' + b + '</td></tr>'; };
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Proposta ' + esc(p.numero) + ' - ' + esc(propNome(p)) + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Space+Grotesk:wght@700&display=swap" rel="stylesheet">' +
      '<style>@page{size:A4;margin:18mm}body{font-family:Inter,Arial,sans-serif;color:#0E1116;font-size:12pt;line-height:1.45;margin:0}h1,h2,.m{font-family:"Space Grotesk",Arial,sans-serif;letter-spacing:-.02em}' +
      '.cab{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #1FCB86;padding-bottom:14px;margin-bottom:22px}.m{font-size:28pt}.m span{color:#1FCB86}h1{font-size:20pt;margin:0 0 4px}h2{font-size:13pt;margin:24px 0 8px}.mut{color:#4A5568;font-size:10.5pt}' +
      'table{width:100%;border-collapse:collapse}td{padding:8px 0;border-bottom:1px solid #E2E8F0;vertical-align:top}.n{text-align:right;white-space:nowrap}.tot td{font-weight:700;border-top:2px solid #0E1116;border-bottom:0;font-size:13pt}ul{padding-left:18px;margin:6px 0}li{margin:3px 0}' +
      '.rod{margin-top:32px;padding-top:12px;border-top:1px solid #E2E8F0;font-size:9.5pt;color:#4A5568}</style></head><body>' +
      '<div class="cab"><div class="m">prumo<span>.</span></div><div class="mut" style="text-align:right">Proposta <b>' + esc(p.numero) + '</b><br>Emitida em ' + dia(p.atualizada_em || p.criada_em) + (p.validade ? '<br>Válida até ' + dia(p.validade) : '') + '</div></div>' +
      '<h1>Sistema de manutenção Prumo</h1><div class="mut">Para <b>' + esc(propNome(p)) + '</b>' + (p.empresa && p.cliente ? ' · aos cuidados de ' + esc(p.cliente) : '') + '</div><h2>Investimento</h2><table>' +
      (v.controle ? lin('Prumo Controle<div class="mut">Painel único com todos os hotéis da rede</div>', brl(v.controle)) : '') +
      (v.itens || []).map(function(i){ return lin('Licença e implantação · ' + esc(i.hotel) + '<div class="mut">' + n(i.aptos) + ' apartamentos · faixa ' + esc(i.faixa) + '</div>', brl(i.valor)); }).join('') +
      (v.desconto ? lin('Desconto (' + String(v.desconto_pct).replace('.', ',') + '%)', '− ' + brl(v.desconto)) : '') + lin('Total, pagamento único', brl(v.total), 'tot') + '</table>' +
      '<h2>Inclui</h2><ul><li>Sistema de cada unidade no computador e no aplicativo, com fotos e alertas no celular</li><li>Chamados, preventivas, checklists, controle de gastos e relatórios em PDF</li>' + (v.controle ? '<li>Painel da rede com ranking, gráficos e relatório consolidado</li>' : '') +
      '<li>Implantação, treinamento da equipe e ' + n(v.suporte_meses || 12) + ' meses de suporte</li><li>Licença de uso sem prazo para acabar e sem mensalidade</li></ul>' +
      '<h2>À parte</h2><table>' + lin('Hora técnica<div class="mut">Ajustes e melhorias sob demanda, com orçamento aprovado antes</div>', brl(v.hora)) + lin('Banco de dados<div class="mut">' + esc(v.infra_texto || '') + '</div>', 'R$ 0 no plano gratuito') + '</table>' +
      (p.obs && p.origem !== 'auto' ? '<h2>Observações</h2><div>' + esc(p.obs).replace(/\n/g, '<br>') + '</div>' : '') +
      '<div class="rod">Valores em reais. Condições de pagamento e prazos conforme contrato.</div><script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body></html>');
    w.document.close();
  };
})();
