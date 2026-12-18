/**
 * Cadastro dos e-books e da newsletter do site → planilha do Google (Apps Script).
 *
 * Recebe dois tipos de cadastro:
 *   - guia (página do e-book): libera o download, com newsletter e pedido de contato opcionais;
 *   - só newsletter (quadro "Receba os próximos artigos" no fim dos artigos e na página do blog):
 *     vai para a aba Downloads com ebook = CONFIG.NEWSLETTER_ORIGEM e recebe um e-mail de boas-vindas.
 * Grava em 3 abas desta planilha:
 *   - Downloads:     todo mundo que baixou (com a prova do consentimento). NÃO vai para o funil de vendas.
 *   - Contatos:      só quem marcou "Quero falar com a equipe", no formato do modelo de contatos do LuviAdv.
 *   - Oportunidades: as mesmas pessoas, no formato do modelo de oportunidades do LuviAdv.
 * Quem pediu contato vai também para as planilhas de importação do escritório (uma planilha por arquivo,
 * como o LuviAdv exige): Contatos_Leads e CRM_Leads. As colunas são casadas pelo NOME do cabeçalho.
 * Importação no LuviAdv: baixar cada uma em .xlsx, primeiro Contatos_Leads, depois CRM_Leads.
 * Nomes de pessoas: caixa alta, sem acento e sem caractere especial (padrão do escritório).
 *
 * Brevo (e-mail), quando BREVO_API_KEY e BREVO_LISTA_ID estão configuradas:
 *   - todo cadastro recebe por e-mail o link do guia (e-mail transacional);
 *   - quem autorizou a newsletter entra na lista da Brevo na hora;
 *   - todo dia (e pelo menu "MRA › Sincronizar newsletter com a Brevo agora") o script consulta a Brevo:
 *     quem cancelou ou foi bloqueado lá passa a "Não" na coluna newsletter, e quem ficou pendente é reenviado.
 *
 * Propriedades do script (Configurações do projeto › Propriedades do script) — NUNCA no código, o repositório é público:
 *   - TURNSTILE_SECRET: chave secreta do anti-robô (Cloudflare Turnstile);
 *   - CONTATOS_LEADS_ID e CRM_LEADS_ID: o código de cada planilha (o trecho do endereço entre /d/ e /edit);
 *   - BREVO_API_KEY: chave da API da Brevo (NÃO é a chave do MCP);
 *   - BREVO_LISTA_ID: o número da lista "Newsletter do blog" na Brevo.
 * Depois de configurar ou mudar essas planilhas, rode `conferirListas` no editor; para a Brevo, `conferirBrevo`.
 *
 * Instalação e manutenção: README do site, seção "E-book e cadastro".
 * Se mudar o texto de uma caixa de consentimento no site, mude também em TEXTOS (e crie uma versão nova).
 */

const CONFIG = {
  // OBRIGATÓRIO para importar Contatos: nome EXATO da empresa cadastrada no LuviAdv
  EMPRESA_LUVIADV: 'MRA ADVOGADOS E ASSOCIADOS',
  FUNIL: 'FUNIL EVERTON COMERCIAL',
  ETAPA: 'NOVA LEAD',
  // opcionais: precisam existir no LuviAdv com o mesmo nome (senão a importação recusa)
  RESPONSAVEL: '',
  ORIGEM_CONTATO: '',
  ETIQUETAS_OPORTUNIDADE: '',          // ex.: 'ebook|site' (as etiquetas precisam estar ativas no LuviAdv)
  TAGS_CONTATO: 'ebook, site',
  TIPO_PESSOA: 'PF',
  // versão da Política de Privacidade em vigor (atualize quando a política mudar)
  POLITICA: 'Política de Privacidade de 18/12/2026',
  MESES_GUARDA: 12,
  // e-mails de boas-vindas por dia (protege a cota de 300/dia da Brevo, que também envia o guia)
  BOAS_VINDAS_POR_DIA: 60,                     // quem só baixou é apagado depois disso (quem assinou a newsletter fica)
  FUSO: 'America/Sao_Paulo',
  // e-books aceitos: identificador enviado pelo site → nome que aparece na planilha e no LuviAdv
  EBOOKS: { 'renegociacao-dividas-rurais': 'Renegociação de Dívidas Rurais' },
  // o que aparece na coluna ebook da aba Downloads para quem só assinou a newsletter
  NEWSLETTER_ORIGEM: 'Só newsletter (assinatura no site)',
  // endereço do PDF de cada e-book (vai no e-mail do guia). Se o domínio do site mudar, mude aqui.
  PDFS: { 'renegociacao-dividas-rurais': 'https://matheusribeiroadv.com.br/assets/docs/guia-renegociacao-dividas-rurais.pdf' },
  SITE: 'https://matheusribeiroadv.com.br',
  // remetente dos e-mails da Brevo: precisa estar cadastrado e ativo em Brevo › Remetentes
  REMETENTE: { name: 'MRA Advogados & Associados', email: 'contato@matheusribeiroadv.com.br' },
};

// Textos EXATOS das caixas de consentimento, por versão (o site informa qual versão mostrou).
const TEXTOS = {
  v1: {
    ebook: 'Concordo com o uso do meu nome e e-mail para receber este guia, conforme a Política de Privacidade.',
    newsletter: 'Quero receber novos artigos do blog por e-mail.',
    contato: 'Quero falar com a equipe sobre o tema e autorizo o contato pelo WhatsApp informado.',
  },
  // quadro de assinatura da newsletter (artigos e página do blog)
  n1: {
    newsletter: 'Quero receber os novos artigos do blog por e-mail e concordo com o uso do meu nome e e-mail para isso, conforme a Política de Privacidade.',
  },
};

// Colunas. Contatos e Oportunidades seguem os modelos do LuviAdv (mesma ordem e mesmos nomes);
// as colunas que começam com "_" são de controle desta planilha. `_na_planilha_luviadv` diz se a
// pessoa entrou em Contatos_Leads/CRM_Leads ("Sim") ou o erro (aí, copie a linha à mão).
const CONTROLE = ['_registrado_em', '_na_planilha_luviadv'];
const LISTAS = { Contatos: 'CONTATOS_LEADS_ID', Oportunidades: 'CRM_LEADS_ID' };
const CAB = {
  // na_brevo: "Sim" quando a pessoa (newsletter) está na lista da Brevo; guia_por_email: "Enviado" ou o erro
  Downloads: ['data_hora', 'ebook', 'nome', 'email', 'newsletter', 'pediu_contato', 'whatsapp',
    'consentimentos', 'politica', 'pagina', 'na_brevo', 'guia_por_email'],
  Contatos: ['empresa', 'nome', 'apelido', 'tipo_pessoa', 'é_lead', 'é_cliente', 'é_fornecedor', 'é_parceiro',
    'email', 'telefone', 'telefone_secundario', 'cargo', 'profissao', 'cpf', 'cnpj', 'identidade', 'razao_social',
    'nome_fantasia', 'estado_civil', 'sexo', 'nascimento', 'pais', 'estado', 'municipio', 'cep', 'endereco',
    'bairro', 'responsavel', 'perfil', 'origem', 'valor_divida', 'tags', 'observacoes'],
  Oportunidades: ['contato_telefone', 'contato_nome', 'titulo', 'funil', 'etapa', 'status', 'valor', 'responsavel',
    'produto', 'etiqueta', 'categoria', 'empresa', 'motivo_perda', 'observacoes', 'criado_em', 'etapa_desde',
    'atualizado_em', 'ganha_em'],
};

/* =========================== Funções puras (testáveis) =========================== */

// texto limpo: sem caracteres de controle, espaços normais, tamanho máximo e sem virar fórmula na planilha
function limpo(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// nome de pessoa no padrão do escritório: "João D'Ávila-Çé" → "JOAO D AVILA CE"
function nomePadrao(v) {
  return String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
}

// cabeçalho comparável: "É_Lead " → "e_lead"
function chaveCab(h) {
  return String(h == null ? '' : h).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim().toLowerCase().replace(/\s+/g, '_');
}

// encaixa `valores` (na ordem de `nossoCab`) nas colunas de `cabDestino`, pelo nome.
// Recusa se o destino não tiver quase todas as colunas do modelo (planilha errada ou cabeçalho mudado).
function alinharPorCabecalho(cabDestino, nossoCab, valores) {
  const pos = {};
  nossoCab.forEach((c, i) => { pos[chaveCab(c)] = i; });
  const linha = cabDestino.map(h => (chaveCab(h) in pos ? valores[pos[chaveCab(h)]] : ''));
  const achadas = cabDestino.filter(h => chaveCab(h) in pos).length;
  if (achadas < Math.ceil(nossoCab.length * 0.8)) {
    throw new Error(`cabeçalho diferente do modelo (${achadas} de ${nossoCab.length} colunas reconhecidas)`);
  }
  return linha;
}

// chaves para achar a mesma pessoa: telefone = DDD + 8 últimos dígitos (com ou sem o 9, com ou sem +55)
function chaveTel(v) {
  let d = String(v == null ? '' : v).replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? d.slice(0, 2) + d.slice(-8) : '';
}
function chaveEmail(v) {
  return String(v == null ? '' : v).trim().toLowerCase();
}

// a pessoa ({tel, email}) aparece em `linhas` (colunas achadas pelo nome em `cab`)? `filtro` opcional por linha
function achaPessoa(cab, linhas, pessoa, filtro) {
  const k = cab.map(chaveCab);
  const iTel = ['telefone', 'telefone_secundario', 'contato_telefone'].map(c => k.indexOf(c)).filter(i => i >= 0);
  const iEmail = k.indexOf('email');
  return linhas.some(l => (!filtro || filtro(l)) && (
    (pessoa.tel && iTel.some(i => chaveTel(l[i]) === pessoa.tel)) ||
    (pessoa.email && iEmail >= 0 && chaveEmail(l[iEmail]) === pessoa.email)));
}

// WhatsApp brasileiro → "(62) 99999-0000"; null se inválido
function telefoneBR(v) {
  let d = String(v == null ? '' : v).replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (/^(\d)\1+$/.test(d)) return null;
  const n = d.slice(2);
  return `(${d.slice(0, 2)}) ${n.length === 9 ? n.slice(0, 5) + '-' + n.slice(5) : n.slice(0, 4) + '-' + n.slice(4)}`;
}

function validar(d) {
  if (!d || typeof d !== 'object') return { ok: false, erro: 'dados' };
  if (d.tipo === 'newsletter') return validarNewsletter(d);
  const textos = TEXTOS[d.textos];
  const ebook = CONFIG.EBOOKS[d.ebook];
  if (!textos || !ebook) return { ok: false, erro: 'ebook' };
  const nome = limpo(d.nome, 120);
  if (nome.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3) return { ok: false, erro: 'nome' };
  const email = limpo(d.email, 254).toLowerCase();
  if (!/^[^\s@'"<>]+@[^\s@'"<>]+\.[a-z]{2,}$/i.test(email)) return { ok: false, erro: 'email' };
  if (d.aceite !== true) return { ok: false, erro: 'aceite' };
  const contato = d.contato === true;
  let whatsapp = '';
  if (contato) {
    whatsapp = telefoneBR(d.whatsapp);
    if (!whatsapp) return { ok: false, erro: 'whatsapp' };
  }
  return {
    ok: true,
    dados: {
      ebookId: d.ebook, ebook, nome, email, contato, whatsapp, textos,
      newsletter: d.newsletter === true,
      pagina: limpo(d.pagina, 200),
    },
  };
}

// cadastro só da newsletter: nome, e-mail e a caixa de autorização (obrigatória)
function validarNewsletter(d) {
  const textos = TEXTOS[d.textos];
  if (!textos || !textos.newsletter || textos.ebook) return { ok: false, erro: 'dados' };
  const nome = limpo(d.nome, 120);
  if (nome.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3) return { ok: false, erro: 'nome' };
  const email = limpo(d.email, 254).toLowerCase();
  if (!/^[^\s@'"<>]+@[^\s@'"<>]+\.[a-z]{2,}$/i.test(email)) return { ok: false, erro: 'email' };
  if (d.aceite !== true) return { ok: false, erro: 'aceite' };
  return {
    ok: true,
    dados: {
      tipo: 'newsletter', ebookId: 'newsletter', ebook: CONFIG.NEWSLETTER_ORIGEM, nome, email,
      contato: false, whatsapp: '', textos, newsletter: true, pagina: limpo(d.pagina, 200),
    },
  };
}

function porCabecalho(cab, valores) {
  return cab.map(c => (c in valores ? valores[c] : ''));
}

// monta as linhas das 3 abas; `fmt(data, padrão)` formata datas no fuso do escritório
function montarLinhas(v, agora, fmt) {
  const dataHora = fmt(agora, 'dd/MM/yyyy HH:mm:ss');
  const data = fmt(agora, 'dd/MM/yyyy');
  const aceitos = v.tipo === 'newsletter' ? [] : [v.textos.ebook];
  if (v.newsletter) aceitos.push(v.textos.newsletter);
  if (v.contato) aceitos.push(v.textos.contato);
  const consentimentos = aceitos.map(t => `"${t}"`).join(' | ');
  const nome = nomePadrao(v.nome);   // padrão do escritório: caixa alta, sem acento nem caractere especial
  const linhas = {
    Downloads: porCabecalho(CAB.Downloads, {
      data_hora: dataHora, ebook: v.ebook, nome, email: v.email,
      newsletter: v.newsletter ? 'Sim' : 'Não', pediu_contato: v.contato ? 'Sim' : 'Não',
      whatsapp: v.whatsapp, consentimentos, politica: CONFIG.POLITICA, pagina: v.pagina,
    }),
  };
  if (v.contato) {
    const obs = `Pediu contato pelo site ao baixar o e-book "${v.ebook}" em ${fmt(agora, 'dd/MM/yyyy HH:mm')}. ` +
      `Texto aceito: "${v.textos.contato}". E-mail: ${v.email}.`;
    linhas.Contatos = porCabecalho(CAB.Contatos, {
      empresa: CONFIG.EMPRESA_LUVIADV, nome, tipo_pessoa: CONFIG.TIPO_PESSOA,
      'é_lead': 'Sim', 'é_cliente': 'Não', 'é_fornecedor': 'Não', 'é_parceiro': 'Não',
      email: v.email, telefone: v.whatsapp, responsavel: CONFIG.RESPONSAVEL, origem: CONFIG.ORIGEM_CONTATO,
      tags: CONFIG.TAGS_CONTATO, observacoes: obs,
    });
    linhas.Oportunidades = porCabecalho(CAB.Oportunidades, {
      contato_telefone: v.whatsapp, contato_nome: nome, titulo: `E-book: ${v.ebook}`,
      funil: CONFIG.FUNIL, etapa: CONFIG.ETAPA, status: 'aberta', responsavel: CONFIG.RESPONSAVEL,
      etiqueta: CONFIG.ETIQUETAS_OPORTUNIDADE, observacoes: obs,
      criado_em: data, etapa_desde: data, atualizado_em: data,
    });
  }
  return linhas;   // Contatos/Oportunidades sem as colunas de controle (o doPost acrescenta)
}

// "dd/MM/yyyy HH:mm[:ss]" → Date (para a limpeza)
function lerData(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(s || ''));
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}

// linhas (índice 0 = 1ª linha de dados) que devem ser apagadas
function linhasVencidas(aba, valores, agora, meses) {
  const limite = new Date(agora.getFullYear(), agora.getMonth() - meses, agora.getDate());
  const iData = aba === 'Downloads' ? 0 : CAB[aba].length;   // Downloads: data_hora; demais: _registrado_em
  const out = [];
  valores.forEach((l, i) => {
    const dt = lerData(l[iData]);
    if (!dt || dt >= limite) return;
    if (aba === 'Downloads' && l[CAB.Downloads.indexOf('newsletter')] === 'Sim') return;   // newsletter: até cancelar
    out.push(i);
  });
  return out;
}

// "JOAO DA SILVA" / "joão da silva" → "Joao da Silva" / "João da Silva" (nome para os e-mails)
function nomeTitulo(s) {
  return String(s == null ? '' : s).replace(/[^A-Za-zÀ-ÖØ-öø-ÿ ]/g, ' ').toLowerCase().split(' ').filter(Boolean)
    .map((p, i) => (i > 0 && /^(da|de|do|das|dos|e)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// e-mail com o link do guia (informativo: sem oferta de serviço — Provimento 205 da OAB)
function emailDoGuia(nomeDigitado, ebook, urlPdf) {
  const primeiro = nomeTitulo(nomeDigitado).split(' ')[0] || '';
  const ola = primeiro ? `Olá, ${escHtml(primeiro)}!` : 'Olá!';
  const p = 'margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#2b2620';
  const miudo = 'margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#6b5d4f';
  return {
    subject: `Seu guia: ${ebook}`,
    htmlContent:
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
      '<body style="margin:0;padding:0;background:#f3eee6">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eee6"><tr><td align="center" style="padding:24px 12px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">' +
      '<tr><td style="background:#211811;padding:22px 28px;font-family:Georgia,\'Times New Roman\',serif;font-size:20px;color:#dcc1a2;letter-spacing:.5px">' +
      'MRA Advogados &amp; Associados</td></tr>' +
      '<tr><td style="padding:28px">' +
      `<p style="${p}">${ola}</p>` +
      `<p style="${p}">Aqui está o guia que você pediu em nosso site: <strong>${escHtml(ebook)}</strong>.</p>` +
      '<p style="margin:24px 0"><a href="' + escHtml(urlPdf) + '" style="display:inline-block;background:#b97c4e;color:#ffffff;' +
      'font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 26px;border-radius:999px">' +
      'Baixar o guia (PDF)</a></p>' +
      `<p style="${p}">O modelo de requerimento pode ser preenchido no próprio arquivo. No celular, abra o PDF num leitor como o Adobe Acrobat Reader.</p>` +
      `<p style="${p}">Este material tem caráter exclusivamente informativo e não substitui a análise individual do seu caso.</p>` +
      '</td></tr>' +
      '<tr><td style="padding:18px 28px;background:#f8f5f0;border-top:1px solid #eadfd2">' +
      `<p style="${miudo}">Você recebeu este e-mail porque pediu o guia em nosso site. Se não foi você, basta ignorar esta mensagem.</p>` +
      `<p style="${miudo}">MRA Advogados &amp; Associados · Matheus Ribeiro Sociedade Individual de Advocacia · OAB/GO nº 6.080<br>` +
      'Alameda das Rosas, 1461, Setor Oeste, Goiânia-GO · ' +
      `<a href="${CONFIG.SITE}/privacidade" style="color:#81532f">Política de Privacidade</a></p>` +
      '</td></tr></table></td></tr></table></body></html>',
  };
}

// boas-vindas a quem assinou só a newsletter (informativo: sem oferta de serviço — Provimento 205 da OAB)
function emailBoasVindas(nomeDigitado) {
  const primeiro = nomeTitulo(nomeDigitado).split(' ')[0] || '';
  const ola = primeiro ? `Olá, ${escHtml(primeiro)}!` : 'Olá!';
  const p = 'margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#2b2620';
  const miudo = 'margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#6b5d4f';
  return {
    subject: 'Inscrição confirmada: artigos do blog MRA',
    htmlContent:
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
      '<body style="margin:0;padding:0;background:#f3eee6">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eee6"><tr><td align="center" style="padding:24px 12px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">' +
      '<tr><td style="background:#211811;padding:22px 28px;font-family:Georgia,\'Times New Roman\',serif;font-size:20px;color:#dcc1a2;letter-spacing:.5px">' +
      'MRA Advogados &amp; Associados</td></tr>' +
      '<tr><td style="padding:28px">' +
      `<p style="${p}">${ola}</p>` +
      `<p style="${p}">Sua inscrição para receber os artigos do nosso blog está confirmada. A cada artigo novo, você recebe um e-mail com o resumo e o link para ler.</p>` +
      `<p style="${p}">Os artigos tratam de crédito rural, renegociação de dívidas e dos direitos do produtor diante dos bancos, sempre com conteúdo informativo.</p>` +
      '<p style="margin:24px 0"><a href="' + CONFIG.SITE + '/blog/?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=boas-vindas" style="display:inline-block;background:#b97c4e;color:#ffffff;' +
      'font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 26px;border-radius:999px">' +
      'Ver os artigos do blog</a></p>' +
      '</td></tr>' +
      '<tr><td style="padding:18px 28px;background:#f8f5f0;border-top:1px solid #eadfd2">' +
      `<p style="${miudo}">Você recebeu este e-mail porque se inscreveu em nosso site. Se não foi você, responda a esta mensagem e retiramos o seu e-mail da lista. Cada edição tem, no rodapé, o link para cancelar a inscrição.</p>` +
      `<p style="${miudo}">MRA Advogados &amp; Associados · Matheus Ribeiro Sociedade Individual de Advocacia · OAB/GO nº 6.080<br>` +
      'Alameda das Rosas, 1461, Setor Oeste, Goiânia-GO · ' +
      `<a href="${CONFIG.SITE}/privacidade" style="color:#81532f">Política de Privacidade</a></p>` +
      '</td></tr></table></td></tr></table></body></html>',
  };
}

// e-mails que cancelaram ou foram bloqueados na Brevo (bloqueio geral ou saída da nossa lista)
function canceladosNaBrevo(contatos, listaId) {
  const fora = {};
  (contatos || []).forEach(c => {
    if (c.emailBlacklisted === true || (c.listUnsubscribed || []).map(Number).includes(Number(listaId))) {
      fora[chaveEmail(c.email)] = true;
    }
  });
  return fora;
}

// linhas da aba Downloads (índice 0 = 1ª linha de dados) que estão como newsletter "Sim" e cujo e-mail cancelou
function linhasParaCancelar(valores, fora) {
  const iN = CAB.Downloads.indexOf('newsletter'), iE = CAB.Downloads.indexOf('email');
  const out = [];
  valores.forEach((l, i) => { if (l[iN] === 'Sim' && fora[chaveEmail(l[iE])]) out.push(i); });
  return out;
}

// quem autorizou a newsletter e ainda não está na Brevo: { email: { nome, linhas: [índices] } }
// (todos = true: todos os inscritos, inclusive os que já estão lá, para atualizar os dados)
function pendentesNaBrevo(valores, todos) {
  const i = n => CAB.Downloads.indexOf(n);
  const out = {};
  valores.forEach((l, k) => {
    if (l[i('newsletter')] !== 'Sim' || (l[i('na_brevo')] === 'Sim' && !todos)) return;
    const e = chaveEmail(l[i('email')]);
    if (!e) return;
    out[e] = out[e] || { nome: '', linhas: [] };
    out[e].nome = nomeTitulo(l[i('nome')]);
    out[e].linhas.push(k);
  });
  return out;
}

/* =========================== Planilha (Apps Script) =========================== */

// Confere o passe anti-robô na Cloudflare. Sem chave configurada, RECUSA (falha fechada).
function captchaValido(token) {
  const segredo = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (!segredo || !token || String(token).length > 2048) return false;
  const r = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post', payload: { secret: segredo, response: String(token) }, muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) return false;
  return JSON.parse(r.getContentText()).success === true;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------- Brevo (API v3) ------------------------------- */

function brevoConfig() {
  const p = PropertiesService.getScriptProperties();
  const chave = (p.getProperty('BREVO_API_KEY') || '').trim();
  const lista = Number((p.getProperty('BREVO_LISTA_ID') || '').trim());
  return chave && lista ? { chave, lista } : null;   // sem as duas, a Brevo fica desligada (o resto funciona)
}

// chamada à API; devolve { codigo, dados }
function brevo(metodo, caminho, corpo) {
  const cfg = brevoConfig();
  if (!cfg) throw new Error('Brevo não configurada');
  const opc = {
    method: metodo, muteHttpExceptions: true,
    headers: { 'api-key': cfg.chave, accept: 'application/json' },
  };
  if (corpo) { opc.contentType = 'application/json'; opc.payload = JSON.stringify(corpo); }
  const r = UrlFetchApp.fetch('https://api.brevo.com/v3' + caminho, opc);
  const txt = r.getContentText();
  let dados = null;
  try { dados = txt ? JSON.parse(txt) : null; } catch (e) { dados = { message: txt.slice(0, 200) }; }
  return { codigo: r.getResponseCode(), dados };
}

function erroBrevo(r) {
  return `ERRO ${r.codigo}${r.dados && r.dados.message ? ': ' + String(r.dados.message).slice(0, 150) : ''}`;
}

// "João da Silva" → { NOME: 'João', SOBRENOME: 'da Silva' } (a saudação da newsletter usa só o NOME)
function nomeEmPartes(nome) {
  const p = nomeTitulo(nome).split(' ').filter(Boolean);
  return { NOME: p[0] || '', SOBRENOME: p.slice(1).join(' ') };
}

// põe (ou atualiza) a pessoa na lista da newsletter. Quem cancelou continua bloqueado: não reinscreve.
function brevoInscrever(email, nome) {
  try {
    const r = brevo('post', '/contacts', {
      email, attributes: nomeEmPartes(nome), listIds: [brevoConfig().lista], updateEnabled: true,
    });
    return r.codigo === 201 || r.codigo === 204 ? 'Sim' : erroBrevo(r);
  } catch (e) {
    console.error('brevoInscrever', e);
    return 'ERRO: ' + e.message;
  }
}

// e-mail com o link do guia (transacional: vai para todo cadastro, conta nos 300 envios por dia do plano grátis)
function brevoEnviarGuia(email, nomeDigitado, ebookId, ebook) {
  try {
    const m = emailDoGuia(nomeDigitado, ebook, CONFIG.PDFS[ebookId]);
    const r = brevo('post', '/smtp/email', {
      sender: CONFIG.REMETENTE, replyTo: CONFIG.REMETENTE, to: [{ email }],
      subject: m.subject, htmlContent: m.htmlContent, tags: ['guia', ebookId],
    });
    return r.codigo === 201 ? 'Enviado' : erroBrevo(r);
  } catch (e) {
    console.error('brevoEnviarGuia', e);
    return 'ERRO: ' + e.message;
  }
}

// e-mail que já saiu da newsletter (cancelou ou foi bloqueado na Brevo)? Quem cancelou só volta pedindo ao
// escritório: um cadastro no site não reinscreve, porque qualquer pessoa pode digitar o e-mail de outra.
function brevoJaCancelou(email) {
  try {
    const r = brevo('get', '/contacts/' + encodeURIComponent(email));
    if (r.codigo !== 200 || !r.dados) return false;            // 404: e-mail novo na Brevo
    return Object.keys(canceladosNaBrevo([r.dados], brevoConfig().lista)).length > 0;
  } catch (e) {
    console.error('brevoJaCancelou', e);
    return false;
  }
}

// conta os e-mails de boas-vindas do dia; acima do limite, não envia (a inscrição vale do mesmo jeito)
function cotaBoasVindas() {
  const props = PropertiesService.getScriptProperties();
  const chave = 'boasvindas_' + Utilities.formatDate(new Date(), CONFIG.FUSO, 'yyyyMMdd');
  const n = Number(props.getProperty(chave) || 0);
  if (n >= CONFIG.BOAS_VINDAS_POR_DIA) return false;
  props.setProperty(chave, String(n + 1));
  return true;
}

// e-mail de boas-vindas da newsletter (transacional; conta nos 300 envios por dia do plano grátis)
function brevoBoasVindas(email, nomeDigitado) {
  if (!cotaBoasVindas()) return 'Não enviadas (limite diário)';
  try {
    const m = emailBoasVindas(nomeDigitado);
    const r = brevo('post', '/smtp/email', {
      sender: CONFIG.REMETENTE, replyTo: CONFIG.REMETENTE, to: [{ email }],
      subject: m.subject, htmlContent: m.htmlContent, tags: ['newsletter', 'boas-vindas'],
    });
    return r.codigo === 201 ? 'Boas-vindas enviadas' : erroBrevo(r);
  } catch (e) {
    console.error('brevoBoasVindas', e);
    return 'ERRO: ' + e.message;
  }
}

function doGet() {
  return json({ ok: true, servico: 'cadastro de e-books MRA' });
}

function doPost(e) {
  let reservado = null;
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.site) return json({ ok: true });                    // campo-armadilha preenchido: robô (finge sucesso)
    const r = validar(d);
    if (!r.ok) return json(r);
    if (!captchaValido(d.captcha)) return json({ ok: false, erro: 'captcha' });
    // trava contra enxurrada (40 / 10 min): conta só envios que já passaram no anti-robô,
    // para que ninguém consiga esgotá-la mandando lixo direto ao endereço
    const cache = CacheService.getScriptCache();
    const fluxo = Number(cache.get('fluxo') || 0);
    if (fluxo >= 40) return json({ ok: false, erro: 'limite' });
    cache.put('fluxo', String(fluxo + 1), 600);
    const v = r.dados;
    const chave = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,
      [v.email, v.ebookId, v.contato, v.newsletter].join('|')));
    if (cache.get(chave)) return json({ ok: true });         // clique duplo / reenvio: não duplica linhas
    cache.put(chave, '1', 600);                               // marca já: as chamadas à Brevo levam alguns segundos
    reservado = { cache, chave };
    const agora = new Date();
    const linhas = montarLinhas(v, agora, (dt, p) => Utilities.formatDate(dt, CONFIG.FUSO, p));
    const registrado = Utilities.formatDate(agora, CONFIG.FUSO, 'dd/MM/yyyy HH:mm:ss');
    // Brevo (se configurada): newsletter na hora e o link do guia por e-mail. Falha não impede o cadastro.
    let naBrevo = '', guia = '';
    if (brevoConfig()) {
      if (v.newsletter) {
        naBrevo = brevoJaCancelou(v.email) ? 'Não — já tinha cancelado; reinscrever só a pedido, pelo contato@'
          : brevoInscrever(v.email, nomeTitulo(v.nome));
      }
      // só newsletter: boas-vindas (só se entrou na lista); guia: o link do PDF
      if (v.tipo === 'newsletter') guia = naBrevo === 'Sim' ? brevoBoasVindas(v.email, v.nome) : '';
      else guia = brevoEnviarGuia(v.email, v.nome, v.ebookId, v.ebook);
    }
    linhas.Downloads[CAB.Downloads.indexOf('na_brevo')] = naBrevo;
    linhas.Downloads[CAB.Downloads.indexOf('guia_por_email')] = guia;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // 1º as planilhas de importação (se falharem, o cadastro fica registrado aqui com o erro).
      // Quem já está nelas ou já foi enviado antes NÃO vai de novo (evita contato e oportunidade duplicados).
      let situacao = '';
      if (linhas.Contatos) {
        const onde = procurarPessoa({ tel: chaveTel(v.whatsapp), email: chaveEmail(v.email) });
        situacao = onde.length ? `Repetido — já estava em ${onde.join(' e ')}; não reenviado` : enviarListas(linhas);
      }
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      Object.keys(linhas).forEach(aba => {
        const l = aba === 'Downloads' ? linhas[aba] : linhas[aba].concat([registrado, situacao]);
        const sh = ss.getSheetByName(aba);
        sh.getRange(sh.getLastRow() + 1, 1, 1, l.length).setNumberFormat('@').setValues([l]);
      });
    } finally {
      lock.releaseLock();
    }
    if (v.tipo === 'newsletter') return json({ ok: true, boasVindas: guia === 'Boas-vindas enviadas' });
    return json({ ok: true, guiaPorEmail: guia === 'Enviado' });
  } catch (err) {
    console.error(err);
    if (reservado) reservado.cache.remove(reservado.chave);  // deu erro: deixa a pessoa tentar de novo
    return json({ ok: false, erro: 'interno' });
  }
}

/** Rode UMA vez, pelo editor (Executar › configurar): cria as abas, o menu e a limpeza diária. */
function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(CONFIG.FUSO);
  Object.keys(CAB).forEach(aba => {
    const cab = aba === 'Downloads' ? CAB[aba] : CAB[aba].concat(CONTROLE);
    const sh = ss.getSheetByName(aba) || ss.insertSheet(aba);
    sh.getRange(1, 1, sh.getMaxRows(), cab.length).setNumberFormat('@');   // tudo como texto: o LuviAdv recebe igual
    sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  ['Página1', 'Sheet1', 'Planilha1'].forEach(n => {
    const sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'limpar').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('limpar').timeBased().everyDays(1).atHour(3).create();
}

// 1ª aba da planilha de importação (Contatos_Leads ou CRM_Leads) e o seu cabeçalho
function abaDaLista(aba) {
  const id = PropertiesService.getScriptProperties().getProperty(LISTAS[aba]);
  if (!id) throw new Error(`falta a propriedade ${LISTAS[aba]}`);
  const sh = SpreadsheetApp.openById(id.trim()).getSheets()[0];
  if (sh.getLastColumn() < 1) throw new Error(`a planilha de ${aba} está sem cabeçalho`);
  return { sh, cab: sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] };
}

// onde a pessoa já está: no histórico desta planilha (só o que chegou às listas, "Sim") e em
// Contatos_Leads/CRM_Leads (inclusive leads de outras origens ainda não importados)
function procurarPessoa(pessoa) {
  const onde = [];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(LISTAS).forEach(aba => {
    const sh = ss.getSheetByName(aba);
    const n = CAB[aba].length;
    if (sh && sh.getLastRow() >= 2) {
      const vals = sh.getRange(1, 1, sh.getLastRow(), n + CONTROLE.length).getValues();
      if (achaPessoa(CAB[aba], vals.slice(1), pessoa, l => l[n + 1] === 'Sim')) onde.push(`histórico de ${aba}`);
    }
    try {
      const { sh: lista, cab } = abaDaLista(aba);
      if (lista.getLastRow() >= 2 &&
          achaPessoa(cab, lista.getRange(2, 1, lista.getLastRow() - 1, cab.length).getValues(), pessoa)) {
        onde.push(lista.getParent().getName());
      }
    } catch (e) { /* planilha indisponível: o enviarListas registra o erro */ }
  });
  return onde;
}

// grava a pessoa em Contatos_Leads e CRM_Leads; devolve "Sim" ou o erro (para a coluna de controle)
function enviarListas(linhas) {
  const erros = [];
  Object.keys(LISTAS).forEach(aba => {
    try {
      const { sh, cab } = abaDaLista(aba);
      const l = alinharPorCabecalho(cab, CAB[aba], linhas[aba]);
      sh.getRange(sh.getLastRow() + 1, 1, 1, l.length).setNumberFormat('@').setValues([l]);
    } catch (e) {
      console.error(aba, e);
      erros.push(`${aba}: ${e.message}`);
    }
  });
  return erros.length ? 'ERRO — copiar à mão. ' + erros.join('; ') : 'Sim';
}

/**
 * Rode pelo editor (Executar › conferirListas) depois de configurar CONTATOS_LEADS_ID e CRM_LEADS_ID:
 * pede a autorização para abrir as duas planilhas e confere os cabeçalhos, SEM gravar nada.
 */
function conferirListas() {
  Object.keys(LISTAS).forEach(aba => {
    const { sh, cab } = abaDaLista(aba);
    alinharPorCabecalho(cab, CAB[aba], CAB[aba]);
    const faltam = CAB[aba].filter(c => !cab.map(chaveCab).includes(chaveCab(c)));
    console.log(`${aba}: OK — "${sh.getParent().getName()}" › aba "${sh.getName()}"` +
      (faltam.length ? ` (colunas do modelo que não existem lá e ficarão de fora: ${faltam.join(', ')})` : ''));
  });
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MRA')
    .addItem('Sincronizar newsletter com a Brevo agora', 'sincronizarBrevoMenu')
    .addToUi();
}

function sincronizarBrevoMenu() {
  SpreadsheetApp.getUi().alert('Newsletter × Brevo', sincronizarBrevo(), SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Newsletter × Brevo (roda todo dia, antes da limpeza, e pelo menu):
 * 1) quem cancelou ou foi bloqueado na Brevo passa a "Não — cancelou na Brevo (data)" na coluna newsletter;
 * 2) quem autorizou e ainda não está na lista da Brevo (pendente ou com erro) é enviado de novo.
 */
function sincronizarBrevo() {
  const cfg = brevoConfig();
  if (!cfg) return 'A Brevo não está configurada (faltam BREVO_API_KEY e BREVO_LISTA_ID).';
  // 1) todos os contatos da conta (1.000 por página)
  const contatos = [];
  for (let offset = 0; ; offset += 1000) {
    const r = brevo('get', `/contacts?limit=1000&offset=${offset}`);
    if (r.codigo !== 200) throw new Error('Brevo: ' + erroBrevo(r));
    const pagina = (r.dados && r.dados.contacts) || [];
    contatos.push.apply(contatos, pagina);
    if (pagina.length < 1000) break;
  }
  const fora = canceladosNaBrevo(contatos, cfg.lista);
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Downloads');
  const n = CAB.Downloads.length;
  const iN = CAB.Downloads.indexOf('newsletter') + 1, iB = CAB.Downloads.indexOf('na_brevo') + 1;
  const hoje = Utilities.formatDate(new Date(), CONFIG.FUSO, 'dd/MM/yyyy');
  // a planilha fica travada só enquanto lê e grava; as chamadas à Brevo acontecem fora da trava
  // (os cadastros novos só acrescentam linhas no fim, então os números das linhas lidas não mudam)
  const lock = LockService.getScriptLock();
  let cancelados, pend;
  lock.waitLock(30000);
  try {
    const valores = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, n).getValues();
    cancelados = linhasParaCancelar(valores, fora);
    cancelados.forEach(i => {
      sh.getRange(i + 2, iN).setValue(`Não — cancelou na Brevo (${hoje})`);
      valores[i][iN - 1] = 'Não';
    });
    pend = pendentesNaBrevo(valores);   // depois de marcar os cancelamentos, para não reenviar quem saiu
  } finally {
    lock.releaseLock();
  }
  // 2) pendentes
  let enviados = 0, erros = 0;
  const situacao = {};
  Object.keys(pend).forEach(email => {
    situacao[email] = brevoInscrever(email, pend[email].nome);
    if (situacao[email] === 'Sim') enviados++; else erros++;
  });
  if (Object.keys(pend).length) {
    lock.waitLock(30000);
    try {
      Object.keys(pend).forEach(email => pend[email].linhas.forEach(i => sh.getRange(i + 2, iB).setValue(situacao[email])));
    } finally {
      lock.releaseLock();
    }
  }
  const msg = `${cancelados.length} linha(s) marcadas como cancelamento; ${enviados} inscrito(s) enviados à Brevo` +
    (erros ? `; ${erros} com erro (veja a coluna na_brevo)` : '') + '.';
  console.log(msg);
  return msg;
}

/** Rode pelo editor depois de configurar BREVO_API_KEY e BREVO_LISTA_ID: confere a chave, a lista e o remetente,
 *  SEM enviar nada. O resultado aparece no Registro de execução. */
function conferirBrevo() {
  const cfg = brevoConfig();
  if (!cfg) throw new Error('Faltam as propriedades BREVO_API_KEY e/ou BREVO_LISTA_ID.');
  const conta = brevo('get', '/account');
  if (conta.codigo !== 200) throw new Error('Chave da API recusada: ' + erroBrevo(conta));
  const lista = brevo('get', `/contacts/lists/${cfg.lista}`);
  if (lista.codigo !== 200) throw new Error(`Lista ${cfg.lista} não encontrada: ` + erroBrevo(lista));
  const rem = brevo('get', '/senders');
  const ok = ((rem.dados && rem.dados.senders) || [])
    .some(s => chaveEmail(s.email) === chaveEmail(CONFIG.REMETENTE.email) && s.active);
  console.log(`Brevo: OK — conta "${conta.dados.companyName}", lista "${lista.dados.name}" (nº ${cfg.lista}).`);
  console.log(ok ? `Remetente ${CONFIG.REMETENTE.email}: ativo.`
    : `ATENÇÃO: o remetente ${CONFIG.REMETENTE.email} não está ativo na Brevo — o e-mail do guia vai falhar até cadastrá-lo.`);
}

/** Rode UMA vez pelo editor quando o formato dos dados enviados à Brevo mudar (por exemplo, nome e sobrenome
 *  separados): reenvia todos os inscritos para atualizar os dados. Quem cancelou continua bloqueado. */
function atualizarInscritosNaBrevo() {
  if (!brevoConfig()) throw new Error('A Brevo não está configurada.');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Downloads');
  const valores = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, CAB.Downloads.length).getValues();
  const todos = pendentesNaBrevo(valores, true);
  let ok = 0;
  const erros = [];
  Object.keys(todos).forEach(email => {
    const s = brevoInscrever(email, todos[email].nome);
    if (s === 'Sim') ok++; else erros.push(s);
  });
  console.log(`${ok} inscrito(s) atualizados na Brevo` + (erros.length ? `; ${erros.length} com erro: ${erros.join(' | ')}` : '.'));
}

/** Rode pelo editor para receber, no SEU e-mail (o da conta Google que executa), o e-mail do guia como o visitante recebe. */
function enviarTesteDoGuia() {
  const para = Session.getActiveUser().getEmail();
  const id = Object.keys(CONFIG.EBOOKS)[0];
  console.log(`Teste para ${para}: ` + brevoEnviarGuia(para, 'Teste', id, CONFIG.EBOOKS[id]));
}

/** Roda todo dia (gatilho criado por configurar): sincroniza a newsletter com a Brevo, aplica o prazo de
 *  guarda e apaga arquivos temporários antigos. */
function limpar() {
  try { sincronizarBrevo(); } catch (e) { console.error('sincronizarBrevo', e); }   // falha na Brevo não impede a limpeza
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const agora = new Date();
  Object.keys(CAB).forEach(aba => {
    const sh = ss.getSheetByName(aba);
    if (!sh || sh.getLastRow() < 2) return;
    const largura = aba === 'Downloads' ? CAB[aba].length : CAB[aba].length + CONTROLE.length;
    const valores = sh.getRange(2, 1, sh.getLastRow() - 1, largura).getValues();
    linhasVencidas(aba, valores, agora, CONFIG.MESES_GUARDA).reverse().forEach(i => sh.deleteRow(i + 2));
  });
  const props = PropertiesService.getScriptProperties();
  const temp = JSON.parse(props.getProperty('temporarios') || '[]');
  const ficam = temp.filter(t => {
    if (Date.now() - t.em < 2 * 864e5) return true;
    try { DriveApp.getFileById(t.id).setTrashed(true); } catch (e) { /* já apagado */ }
    return false;
  });
  props.setProperty('temporarios', JSON.stringify(ficam));
  const hoje = 'boasvindas_' + Utilities.formatDate(agora, CONFIG.FUSO, 'yyyyMMdd');
  props.getKeys().filter(k => k.startsWith('boasvindas_') && k !== hoje).forEach(k => props.deleteProperty(k));
}
