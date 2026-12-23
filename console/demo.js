/* Prumo Console: demonstracoes com codigo de 14 dias no Grupo Vale Verde.
   Usa a central: prumo_demos, prumo_demo_criar, prumo_demo_ajustar. */
(function(){
  var DM = null, carregando = false;
  var PLAY = 'https://play.google.com/store/apps/details?id=app.prumo.manutencao';
  var ENTRADA = 'https://prumo-app.prumo-4cc.workers.dev/';

  var ref = document.querySelector('.nav[data-v="contratos"]') || document.querySelector('.nav[data-v="implantar"]') || document.querySelector('.nav[data-v="redes"]');
  var bt = document.createElement('button');
  bt.className = 'nav'; bt.dataset.v = 'demos';
  bt.innerHTML = '<i class="ti ti-player-play" aria-hidden="true"></i> Demonstrações';
  if (ref) ref.insertAdjacentElement('afterend', bt);
  bt.addEventListener('click', function(){
    S.v = 'demos';
    document.querySelectorAll('.nav[data-v]').forEach(function(x){ x.classList.toggle('on', x === bt); });
    render();
  });
  document.querySelectorAll('.nav[data-v]').forEach(function(b){ if (b !== bt) b.addEventListener('click', function(){ bt.classList.remove('on'); }); });
  var renderAntes = window.render;
  window.render = function(){
    if (S.v === 'demos') { $('vista').innerHTML = vDemos(); carregarDm(); return; }
    renderAntes();
  };

  async function carregarDm(){
    if (carregando || !S.tk) return; carregando = true;
    try { DM = await rpc('prumo_demos', { p_token: S.tk }); } catch (e) { toast(msgErro(e)); }
    carregando = false;
    if (S.v === 'demos') $('vista').innerHTML = vDemos();
  }
  function quando(v){ return v ? dt(v) : '—'; }
  function situacao(d){
    if (d.bloqueado) return ['off', 'Bloqueado'];
    var falta = (new Date(d.expira_em) - Date.now()) / 864e5;
    if (falta <= 0) return ['off', 'Expirado'];
    if (!d.usos) return ['teste', 'Ainda não entrou'];
    return falta <= 3 ? ['warn', 'Termina em ' + Math.ceil(falta) + ' dia(s)'] : ['ok', 'Ativo · ' + Math.ceil(falta) + ' dias'];
  }

  function vDemos(){
    var topo = '<div class="topo"><div><h1>Demonstrações</h1><p>Cada interessado recebe um código de 6 dígitos que abre o Grupo Vale Verde por 14 dias. Os dados da demonstração voltam ao original todo dia às 4h.</p></div>' +
      '<button class="btn pri" onclick="dmForm()"><i class="ti ti-plus" aria-hidden="true"></i> Criar código</button></div>';
    if (!DM) return topo + '<section class="painel"><div class="vazio">Carregando...</div></section>';
    var L = DM.lista || [];
    var ativos = L.filter(function(d){ return !d.bloqueado && new Date(d.expira_em) > Date.now(); });
    var entraram = L.filter(function(d){ return d.usos > 0; });
    var kp = '<div class="kpis">' + kpi('Códigos ativos', n(ativos.length), L.length + ' no total') +
      kpi('Já entraram', n(entraram.length), L.length ? Math.round(entraram.length / L.length * 100) + '% dos pedidos' : '—') +
      kpi('Pedidos em 7 dias', n(L.filter(function(d){ return Date.now() - new Date(d.criado_em) < 7 * 864e5; }).length), 'pelo site e pelo Console') + '</div>';
    var aviso = DM.disponivel ? '' : '<div class="aviso" style="margin-bottom:14px"><i class="ti ti-alert-triangle" aria-hidden="true"></i><div>A rede de demonstração (Grupo Vale Verde) não está ativa na central. Os códigos não abrem nada até ela voltar.</div></div>';
    var tab = L.length ? '<div class="tbl-wrap"><table><thead><tr><th>Interessado</th><th>Código</th><th>Situação</th><th>Pedido</th><th>Expira</th><th class="n">Entradas</th><th>Última entrada</th><th></th></tr></thead><tbody>' +
      L.map(function(d, i){
        var s = situacao(d);
        return '<tr><td><b>' + esc(d.nome) + '</b>' + (d.empresa ? '<div class="sync">' + esc(d.empresa) + '</div>' : '') +
          (d.email ? '<div class="sync">' + esc(d.email) + (d.fone ? ' · ' + esc(d.fone) : '') + '</div>' : '') + '</td>' +
          '<td><b style="letter-spacing:2px">' + esc(d.numero) + '</b><div class="sync">' + esc(d.origem === 'console' ? 'criado no Console' : 'pedido no site') + '</div></td>' +
          '<td><span class="pill ' + s[0] + '">' + esc(s[1]) + '</span></td><td>' + quando(d.criado_em) + '</td><td>' + quando(d.expira_em) + '</td>' +
          '<td class="n">' + n(d.usos) + '</td><td>' + quando(d.ultimo_uso) + '</td>' +
          '<td><div style="display:flex;flex-direction:column;gap:4px;align-items:stretch"><button class="btn sm" onclick="dmEnviar(' + i + ')">Mensagem</button>' +
          '<button class="btn sm" onclick="dmAjustar(' + i + ',\'estender\')">+14 dias</button>' +
          (d.bloqueado ? '<button class="btn sm" onclick="dmAjustar(' + i + ',\'liberar\')">Liberar</button>' : '<button class="btn sm del" onclick="dmAjustar(' + i + ',\'bloquear\')">Bloquear</button>') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="vazio">Nenhum pedido de demonstração ainda. O formulário fica no site da Prumo, e você também pode criar um código aqui.</div>';
    return topo + aviso + kp + '<section class="painel" style="margin-top:14px">' + tab +
      '<p style="font-size:13px;color:var(--mut);margin-top:10px">Pedidos feitos no site também entram em Contatos do site. Um e-mail só ganha um código a cada 30 dias.</p></section>';
  }

  window.dmForm = function(){
    modal('Criar código de demonstração', '<form class="form" id="f-dm">' +
      campo('dm-nome', 'Nome do interessado', '') + campo('dm-emp', 'Hotel ou empresa', '') +
      campo('dm-email', 'E-mail', '', 'email') + campo('dm-dias', 'Dias de acesso', 14, 'number', { attrs: 'min="1" max="90"' }) +
      '<div class="full" id="dm-msg"></div><div class="full barra-acoes"><button type="button" class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" type="submit">Criar</button></div></form>');
    $('f-dm').addEventListener('submit', async function(ev){
      ev.preventDefault();
      try {
        var r = await rpc('prumo_demo_criar', { p_token: S.tk, p_nome: $('dm-nome').value.trim(), p_email: $('dm-email').value.trim(), p_empresa: $('dm-emp').value.trim(), p_dias: Number($('dm-dias').value) || 14 });
        await carregarDm();
        var i = (DM.lista || []).findIndex(function(d){ return d.id === r.id; });
        if (i >= 0) dmEnviar(i); else fecharModal();
      } catch (e) { $('dm-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
    });
  };

  window.dmEnviar = function(i){
    var d = DM.lista[i], exp = new Date(d.expira_em).toLocaleDateString('pt-BR');
    var txt = 'Olá' + (d.nome ? ', ' + d.nome.split(' ')[0] : '') + '!\n\n' +
      'Seu acesso de demonstração ao Prumo está liberado até ' + exp + '.\n\n' +
      'Código: ' + d.numero + '\n\n' +
      'No celular: instale o App Prumo pela Google Play (' + PLAY + ') e digite o código.\n' +
      'No computador: ' + ENTRADA + 'sistema/?c=' + d.numero + ' (já entra com o código). Se preferir, abra ' + ENTRADA + ' e digite o código.\n\n' +
      'A demonstração usa o Grupo Vale Verde, uma rede fictícia com três hotéis. Pode abrir chamados, mudar e testar à vontade: os dados voltam ao original toda madrugada.\n\n' +
      'Qualquer dúvida, é só responder.\n\nEquipe Prumo\nprumo@athosadm.com.br';
    modal('Mensagem para ' + d.nome, '<textarea id="dm-txt" rows="14" style="width:100%;height:320px;font:inherit;padding:10px;border:1px solid var(--s3);border-radius:8px">' + esc(txt) + '</textarea>' +
      '<div class="barra-acoes" style="margin-top:12px;flex-wrap:wrap"><button class="btn" id="dm-cp"><i class="ti ti-copy" aria-hidden="true"></i> Copiar texto</button>' +
      (d.email ? '<button class="btn pri" id="dm-gm"><i class="ti ti-brand-gmail" aria-hidden="true"></i> Abrir no Gmail</button>' : '') + '</div>');
    $('dm-cp').onclick = function(){ navigator.clipboard.writeText($('dm-txt').value).then(function(){ toast('Texto copiado.'); }, function(){ toast('Não consegui copiar.'); }); };
    if ($('dm-gm')) $('dm-gm').onclick = function(){
      window.open('https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(d.email) + '&su=' + encodeURIComponent('Seu acesso de demonstração ao Prumo') + '&body=' + encodeURIComponent($('dm-txt').value), '_blank', 'noopener');
    };
  };

  window.dmAjustar = async function(i, acao){
    var d = DM.lista[i];
    if (acao === 'bloquear' && !confirmar('Bloquear o código de ' + d.nome + '? A pessoa deixa de entrar na demonstração.')) return;
    try { await rpc('prumo_demo_ajustar', { p_token: S.tk, p_id: d.id, p_acao: acao, p_dias: 14 }); await carregarDm(); toast(acao === 'estender' ? 'Prazo estendido em 14 dias.' : 'Código atualizado.'); }
    catch (e) { toast(msgErro(e)); }
  };
})();
