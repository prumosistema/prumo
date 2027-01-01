/* Prumo Console: cadastro do cliente, hoteis, codigos, kit de entrega, instalador e encerramento.
   A implantacao em si (cliente novo, colocar no ar) fica em clientes.js. */
(function(){
  var IMP = { info: null, codigos: {}, extra: {}, contr: {}, prog: null };
  var SITE = 'https://athosadm.com.br/prumo/';
  AO_CARREGAR.push(function(a){ IMP.info = a.instalador; IMP.codigos = a.codigos || {}; IMP.extra = a.extra || {}; IMP.contr = a.aptos || {}; IMP.prog = a.programas; });
  async function carregarImp(){ await recarregar(); }

  function progErro(e){ return /falta o token/i.test(String(e && e.message || e)) ? telaToken() : '<div class="erro">' + esc(msgErro(e)) + '</div>'; }
  window.progPedir = progPedir;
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
          '<li>Quando quiser limpar a lista, use <b>Excluir da lista</b> na ficha do cliente.</li></ol>' +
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
      (ativa ? '<div class="erro">Esta rede está ' + esc(r.status) + '. Encerre o cliente antes de excluir.</div>' :
        '<div class="campo full" style="margin-top:12px"><label for="ex-rede">Para confirmar, digite o nome da rede: <b>' + esc(r.nome) + '</b></label><input id="ex-rede" type="text" autocomplete="off"></div>' +
        '<div class="barra-acoes" style="margin-top:14px"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn del" id="ex-rede-b" disabled><i class="ti ti-trash" aria-hidden="true"></i> Excluir rede</button></div>'));
    if (ativa) return;
    $('ex-rede').oninput = function(){ $('ex-rede-b').disabled = this.value.trim() !== r.nome; };
    $('ex-rede-b').onclick = async function(){
      this.disabled = true;
      try {
        await rpc('prumo_rede_excluir', { p_token: S.tk, p_rede: r.id, p_confirma: $('ex-rede').value.trim() });
        fecharModal(); toast(r.nome + ' foi excluída da central.');
        await carregar(); ir('clientes');
      } catch (e) { toast(msgErro(e)); this.disabled = false; }
    };
  };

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
  window.slugDe = slugDe;
  function slugDe(t, prefixo){
    var s = String(t || '');
    if (prefixo && s.toLowerCase().indexOf(prefixo.trim().toLowerCase()) === 0) s = s.slice(prefixo.trim().length);
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }
  var NR = null;

  window.redeForm = async function(i){
    var novo = i == null, r = novo ? {} : S.d.redes[i];
    var ex = novo ? {} : (IMP.extra[r.id] || {});
    var prot = !novo && (S.a.protegidas || {})[r.id];
    NR = { r: r, novo: novo, produto: ex.produto || 'controle', categoria: r.categoria === 'pousada' ? 'pousada' : 'hotel', slugMexido: !novo,
      plano: (ex.hoteis_plano || []).map(function(h){ return { nome: h.nome, slug: h.slug, aptos: h.aptos || '', mexido: true }; }) };
    if (NR.produto === 'controle' && !NR.plano.length) NR.plano.push({ nome: '', slug: '', aptos: '', mexido: false });
    var st = ['teste','ativa','suspensa'].map(function(s){ return '<option value="' + s + '"' + ((r.status || 'teste') === s ? ' selected' : '') + '>' + { teste: 'Em teste', ativa: 'Ativo', suspensa: 'Suspenso' }[s] + '</option>'; }).join('');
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
      '<div class="campo full so-hotel"><label for="r-cat">Preço pela tabela de</label><select id="r-cat"><option value="hotel">Hotel independente</option><option value="pousada"' + (NR.categoria === 'pousada' ? ' selected' : '') + '>Pousada</option></select></div>' +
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
      '<div class="campo"><label for="r-st">Situação</label><select id="r-st"' + (prot ? ' disabled title="Rede protegida"' : '') + '>' + st + '</select></div>' +
      campo('r-pl', 'Plano', r.plano || 'licenca') + campo('r-val', 'Valor da licença (R$)', r.valor_licenca, 'number', { attrs: 'min="0" step="0.01"' }) +
      '<div class="so-rede">' + campo('r-lim', 'Hotéis contratados', r.limite_hoteis, 'number', { attrs: 'min="0" step="1"', dica: 'Vazio = sem limite.' }) + '</div>' +
      campo('r-cui', 'Plano de cuidado até', r.cuidado_ate, 'date') +
      '<div class="full so-rede"><div class="rot" style="margin-top:8px">Hotéis da rede</div>' +
        '<p style="font-size:13px;color:var(--mut);margin:4px 0 8px">Nome, apartamentos contratados e identificador. São criados no banco do cliente ao colocar no ar. Só a Prumo inclui hotéis novos.</p>' +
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
        await rpc('prumo_rede_categoria', { p_token: S.tk, p_rede: id, p_categoria: p === 'hotel' ? $('r-cat').value : '' });
        await carregar(); fecharModal(); ir('cliente', slug);
        toast(novo ? 'Cliente cadastrado.' : 'Cadastro salvo.');
      } catch (e) { $('r-msg').innerHTML = '<div class="erro">' + esc(msgErro(e)) + '</div>'; bt.disabled = false; }
    });
  };

  /* ao abrir os Hotéis de uma rede, traz os contratos de apartamentos */
  var hoteisAntes = window.hoteis;
  if (typeof hoteisAntes === 'function') window.hoteis = async function(i, msg){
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

})();
