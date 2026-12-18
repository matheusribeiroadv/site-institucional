/* Quadro "Receba os próximos artigos por e-mail" (fim dos artigos e página do blog).
   Envia nome, e-mail e a autorização para a mesma planilha do guia (Google Apps Script,
   tools/apps-script/ebook-cadastro.gs), como cadastro do tipo "newsletter". O endereço do script e a
   chave pública do anti-robô (Cloudflare Turnstile) ficam em data-endpoint e data-turnstile no <form>.
   O texto da caixa de autorização precisa ser IGUAL ao de TEXTOS.n1 no script (prova do consentimento). */
(function () {
  'use strict';
  var forms = document.querySelectorAll('form.nl-form');
  if (!forms.length) return;

  var EMAIL = /^[^\s@'"<>]+@[^\s@'"<>]+\.[a-z]{2,}$/i;
  var ERRO = 'Não foi possível concluir a inscrição agora. Tente de novo em instantes ou peça a inscrição pelo e-mail contato@matheusribeiroadv.com.br.';
  var MSG = {
    nome: 'Confira o nome informado.', email: 'Confira o e-mail informado.',
    aceite: 'Marque a caixa de autorização para assinar.', limite: ERRO, interno: ERRO, dados: ERRO,
    captcha: 'Não foi possível confirmar a verificação de segurança. Tente de novo ou peça a inscrição pelo e-mail contato@matheusribeiroadv.com.br.'
  };

  // o script da Cloudflare é carregado uma vez só, quando alguém começa a preencher um dos quadros
  var turnstile = { carregou: false, pronto: false, fila: [] };
  var comTurnstile = function (cb) {
    if (turnstile.pronto) return cb();
    turnstile.fila.push(cb);
    if (turnstile.carregou) return;
    turnstile.carregou = true;
    window.nlCaptchaPronto = function () {
      turnstile.pronto = true;
      var f = turnstile.fila; turnstile.fila = [];
      f.forEach(function (x) { x(); });
    };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=nlCaptchaPronto';
    s.async = true;
    s.onerror = function () { var f = turnstile.fila; turnstile.fila = []; f.forEach(function (x) { x(true); }); };
    document.head.appendChild(s);
  };

  Array.prototype.forEach.call(forms, function (form) {
    var el = function (n) { return form.elements.namedItem(n); };
    var caixa = form.closest('.nl-box');
    if (!form.getAttribute('data-endpoint')) return;   // sem o endereço do script, o quadro continua escondido
    caixa.hidden = false;                               // só aparece com o JavaScript funcionando (sem ele, os dados iriam no endereço da página)
    var status = form.querySelector('.lead-status');
    var botao = form.querySelector('.lead-submit');
    var rotulo = botao.textContent;
    var sitekey = function () { return form.getAttribute('data-turnstile'); };   // lida na hora de usar
    var cap = { token: null, id: null, esperando: [], interativo: false };

    var regras = {
      nome: function (v) { return !v ? 'Informe seu nome.' : v.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3 ? 'Nome muito curto.' : null; },
      email: function (v) { return !v ? 'Informe seu e-mail.' : EMAIL.test(v) ? null : 'E-mail inválido. Confira, por exemplo: nome@gmail.com'; },
      aceite: function () { return el('aceite').checked ? null : 'Marque esta caixa para assinar.'; }
    };
    var campo = function (n) { return el(n).closest('.field'); };
    var mostrar = function (n, msg) {
      var c = campo(n), e = c.querySelector('.field-error');
      c.classList.toggle('invalid', !!msg);
      c.classList.toggle('valid', !msg && n !== 'aceite');
      el(n).setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (e) e.textContent = msg || '';
    };
    var validar = function (n) { var m = regras[n](el(n).value.trim()); mostrar(n, m); return !m; };
    var aviso = function (msg, tipo) { status.textContent = msg; status.className = 'lead-status' + (tipo ? ' ' + tipo : ''); };

    ['nome', 'email'].forEach(function (n) {
      el(n).addEventListener('blur', function () { if (this.value.trim()) validar(n); });
      el(n).addEventListener('input', function () { if (campo(n).classList.contains('invalid')) validar(n); });
    });
    el('aceite').addEventListener('change', function () { validar('aceite'); });

    // ---------- anti-robô: um widget por quadro, invisível a não ser que a Cloudflare peça um clique ----------
    var entregar = function () { var f = cap.esperando; cap.esperando = []; f.forEach(function (cb) { cb(cap.token); }); };
    var montarCaptcha = function () {
      if (!sitekey() || cap.id !== null) return;
      comTurnstile(function (falhou) {
        if (falhou || !window.turnstile) return entregar();
        cap.id = window.turnstile.render(form.querySelector('.nl-captcha'), {
          sitekey: sitekey(), action: 'newsletter', language: 'pt-br', theme: 'dark', size: 'flexible',
          appearance: 'interaction-only',
          callback: function (t) { cap.token = t; cap.interativo = false; entregar(); },
          'expired-callback': function () { cap.token = null; },
          'error-callback': function () { cap.token = null; entregar(); },
          'before-interactive-callback': function () {
            cap.interativo = true;
            aviso('Confirme a verificação de segurança logo acima do botão.', 'error');
          }
        });
      });
    };
    form.addEventListener('focusin', montarCaptcha);
    var obterPasse = function () {
      return new Promise(function (ok) {
        if (!sitekey() || cap.token) return ok(cap.token);
        montarCaptcha();
        cap.esperando.push(ok);
        (function vigiar(t) {
          setTimeout(function () {
            if (cap.esperando.indexOf(ok) < 0) return;
            if (cap.interativo && t < 180) return vigiar(t + 20);
            cap.esperando.splice(cap.esperando.indexOf(ok), 1); ok(null);
          }, 20000);
        })(20);
      });
    };
    var renovarPasse = function () { cap.token = null; if (window.turnstile && cap.id !== null) window.turnstile.reset(cap.id); };

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ruins = ['nome', 'email', 'aceite'].filter(function (n) { return !validar(n); });
      if (ruins.length) { el(ruins[0]).focus(); aviso(''); return; }
      var endpoint = form.getAttribute('data-endpoint');
      if (!endpoint) { aviso(ERRO, 'error'); return; }

      var dados = {
        tipo: 'newsletter',
        textos: form.getAttribute('data-textos'),
        nome: el('nome').value.trim(),
        email: el('email').value.trim(),
        aceite: el('aceite').checked,
        pagina: location.pathname,
        site: el('site').value
      };
      botao.disabled = true;
      botao.textContent = 'Enviando…';
      aviso('Enviando…', 'is-sending');
      var controle = 'AbortController' in window ? new AbortController() : null;
      var prazo;

      obterPasse()
        .then(function (passe) {
          if (sitekey() && !passe) throw new Error('captcha');
          dados.captcha = passe || '';
          prazo = setTimeout(function () { if (controle) controle.abort(); }, 20000);
          // corpo em texto simples: o Google Apps Script aceita sem bloqueio de CORS
          return fetch(endpoint, { method: 'POST', body: JSON.stringify(dados), signal: controle ? controle.signal : undefined });
        })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r || !r.ok) throw new Error((r && r.erro) || 'interno');
          var pronto = caixa.querySelector('.nl-pronto');
          form.hidden = true;
          caixa.querySelector('.nl-intro').hidden = true;
          pronto.hidden = false;
          pronto.querySelector('.nl-pronto-email').hidden = r.boasVindas !== true;
          pronto.querySelector('.nl-pronto-titulo').focus();
          if (window.umami && window.umami.track) {
            window.umami.track('newsletter-cadastro', { origem: caixa.getAttribute('data-origem') || 'site' });
          }
          if (window.mraEvento) window.mraEvento('newsletter_cadastro', { origem: caixa.getAttribute('data-origem') || 'site' });
        })
        .catch(function (e) {
          aviso(MSG[e && e.message] || ERRO, 'error');
          if (e && regras[e.message]) { mostrar(e.message, MSG[e.message]); el(e.message).focus(); }
        })
        .then(function () {
          clearTimeout(prazo);
          renovarPasse();
          botao.disabled = false;
          botao.textContent = rotulo;
        });
    });
  });
})();
