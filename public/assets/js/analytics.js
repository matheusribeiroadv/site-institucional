/* Google Analytics (GA4) com consentimento.
 *
 * - Nada do Google é carregado antes de o visitante clicar em "Aceitar" no aviso de cookies.
 *   A escolha fica no navegador (localStorage "mra-cookies": "sim" ou "nao") e pode ser mudada
 *   pelo botão "Cookies" do rodapé (qualquer elemento com data-cookies).
 * - Sem remarketing nem anúncios personalizados (ad_personalization negado, Google Signals desligado):
 *   o Analytics serve para contar visitas e para dizer ao Google Ads quais cliques viraram contato.
 * - Conversões (marcar como "evento principal" no GA4 e importar no Google Ads):
 *     contato_whatsapp   clique em qualquer link wa.me (parâmetro "local" = data-umami-event do link)
 *     contato_telefone   clique em link tel:
 *     lead_formulario    formulário de contato enviado (main.js)
 *     ebook_cadastro     cadastro do guia em PDF (ebook.js)
 *     newsletter_cadastro  assinatura da newsletter (newsletter.js)
 *     como_chegar        clique no "Como chegar" (Google Maps)
 * - Fora do domínio oficial (prévia local), o script do Google não é carregado e os eventos
 *   só aparecem no console, para não misturar testes com os dados reais.
 */
(function () {
  'use strict';
  var GA_ID = 'G-XV96JYXR63';
  var CHAVE = 'mra-cookies';
  var PRODUCAO = location.hostname === 'matheusribeiroadv.com.br';
  var d = document;
  var carregado = false;

  var ler = function () { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } };
  var gravar = function (v) { try { localStorage.setItem(CHAVE, v); } catch (e) {} };

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  var carregar = function () {
    if (carregado) return;
    carregado = true;
    gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied'
    });
    gtag('js', new Date());
    gtag('config', GA_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: 60 * 60 * 24 * 395   // cookies do Google duram ~13 meses (o padrão é 2 anos)
    });
    if (!PRODUCAO) { console.info('[analytics] prévia: o Google Analytics só carrega no site oficial'); return; }
    var s = d.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    d.head.appendChild(s);
  };

  // recusou depois de ter aceitado: avisa o Google e apaga os cookies dele (_ga, _gcl...)
  var revogar = function () {
    if (carregado) {
      gtag('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied' });
    }
    var dominios = ['', '; domain=' + location.hostname, '; domain=.' + location.hostname.replace(/^www\./, '')];
    d.cookie.split(';').forEach(function (c) {
      var nome = c.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat|_gcl)/.test(nome)) return;
      dominios.forEach(function (dom) { d.cookie = nome + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + dom; });
    });
  };

  // eventos: nomes do GA4 só aceitam letras, números e "_" (até 40 caracteres)
  window.mraEvento = function (nome, dados) {
    if (ler() !== 'sim') return;
    var n = String(nome).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    if (!PRODUCAO) console.info('[analytics] evento', n, dados || {});
    gtag('event', n, dados || {});
  };

  d.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var local = a.getAttribute('data-umami-event') || location.pathname;
    if (/wa\.me\//.test(href)) window.mraEvento('contato_whatsapp', { local: local });
    else if (/^tel:/.test(href)) window.mraEvento('contato_telefone', { local: local });
    else if (/maps\.google\.|google\.[a-z.]+\/maps/.test(href)) window.mraEvento('como_chegar', { local: local });
  }, true);

  // ---------- aviso de cookies ----------
  var fechar = function () {
    var b = d.getElementById('cookiesAviso');
    if (b) b.remove();
    d.body.classList.remove('cookies-aberto');
  };

  var escolher = function (v) {
    gravar(v);
    if (v === 'sim') carregar(); else revogar();
    fechar();
  };

  var abrir = function () {
    if (d.getElementById('cookiesAviso')) return;
    var b = d.createElement('div');
    b.id = 'cookiesAviso';
    b.className = 'cookies-aviso';
    b.setAttribute('role', 'region');
    b.setAttribute('aria-label', 'Aviso de cookies');
    b.innerHTML =
      '<p>Usamos cookies do Google Analytics para contar as visitas e saber quais anúncios trazem contatos. ' +
      'Eles só funcionam se você aceitar. <a href="/privacidade#cookies">Saiba mais</a></p>' +
      '<div class="cookies-botoes">' +
      '<button type="button" class="btn btn-ghost" data-escolha="nao">Recusar</button>' +
      '<button type="button" class="btn btn-primary" data-escolha="sim">Aceitar</button>' +
      '</div>';
    b.addEventListener('click', function (e) {
      var bt = e.target.closest('[data-escolha]');
      if (bt) escolher(bt.getAttribute('data-escolha'));
    });
    d.body.appendChild(b);
    d.body.classList.add('cookies-aberto');
  };

  // botão "Cookies" do rodapé (e o da política de privacidade): reabre o aviso
  d.addEventListener('click', function (e) {
    var bt = e.target.closest ? e.target.closest('[data-cookies]') : null;
    if (!bt) return;
    e.preventDefault();
    fechar();
    abrir();
    var primeiro = d.querySelector('#cookiesAviso button');
    if (primeiro) primeiro.focus();
  });

  var iniciar = function () {
    var v = ler();
    if (v === 'sim') carregar();
    else if (v !== 'nao') abrir();
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
