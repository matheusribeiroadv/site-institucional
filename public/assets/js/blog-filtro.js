/* Página do blog: filtro por tema.
   Os botões são montados a partir da categoria (.post-tag) de cada artigo, com as contagens: ao publicar um
   artigo com um tema novo, o botão aparece sozinho. O tema escolhido vai para o endereço (?tema=…), para
   poder ser compartilhado. Sem JavaScript, o filtro não aparece e todos os artigos ficam visíveis. */
(function () {
  'use strict';
  var lista = document.querySelector('.blog-lista');
  var barra = lista && lista.querySelector('.blog-filtro');
  if (!barra) return;
  var chips = barra.querySelector('.blog-filtro-chips');
  var aviso = document.getElementById('blogFiltroAviso');
  var cabAnteriores = lista.querySelector('.post-anteriores-cab');
  var rotuloDestaque = lista.querySelector('.post-destaque .post-rotulo');

  var slug = function (t) {
    return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  };
  // o destaque fica dentro de um <div class="reveal">: é o invólucro que some
  var bloco = function (a) { return a.classList.contains('post-destaque') ? a.parentElement : a; };

  var artigos = Array.prototype.slice.call(lista.querySelectorAll('article.post-destaque, article.post-linha'));
  var temas = {};
  artigos.forEach(function (a) {
    var tag = a.querySelector('.post-tag');
    var nome = tag ? tag.textContent.trim() : '';
    a.setAttribute('data-tema', slug(nome));
    if (!nome) return;
    temas[slug(nome)] = temas[slug(nome)] || { nome: nome, n: 0 };
    temas[slug(nome)].n++;
  });
  if (Object.keys(temas).length < 2) return;   // com um tema só, filtrar não faz sentido

  var botoes = [];
  var criar = function (valor, nome, n) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'blog-chip';
    b.setAttribute('data-tema', valor);
    b.setAttribute('aria-pressed', 'false');
    var t = document.createElement('span'); t.textContent = nome;
    var c = document.createElement('span'); c.className = 'blog-chip-n'; c.textContent = n;
    c.setAttribute('aria-label', n === 1 ? '1 artigo' : n + ' artigos');
    b.appendChild(t); b.appendChild(c);
    chips.appendChild(b);
    botoes.push(b);
  };
  criar('', 'Todos', artigos.length);
  Object.keys(temas)
    .sort(function (x, y) { return temas[x].nome.localeCompare(temas[y].nome, 'pt-BR'); })
    .forEach(function (k) { criar(k, temas[k].nome, temas[k].n); });

  var aplicar = function (tema, anunciar) {
    if (tema && !temas[tema]) tema = '';
    var visiveis = 0, linhasVisiveis = 0;
    artigos.forEach(function (a) {
      var mostra = !tema || a.getAttribute('data-tema') === tema;
      var el = bloco(a);
      el.hidden = !mostra;
      if (mostra) {
        visiveis++;
        if (!a.classList.contains('post-destaque')) linhasVisiveis++;
        el.style.opacity = '1'; el.style.transform = 'none';   // sem esperar a animação de entrada
      }
    });
    // com filtro, "Mais recente" e "Artigos anteriores" deixam de fazer sentido
    if (cabAnteriores) cabAnteriores.hidden = !!tema || !linhasVisiveis;
    if (rotuloDestaque) rotuloDestaque.hidden = !!tema;
    botoes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tema') === tema)); });
    if (anunciar) {
      aviso.textContent = tema
        ? (visiveis === 1 ? '1 artigo' : visiveis + ' artigos') + ' sobre ' + temas[tema].nome + '.'
        : 'Mostrando todos os ' + visiveis + ' artigos.';
    }
    try {
      var u = new URL(location.href);
      if (tema) u.searchParams.set('tema', tema); else u.searchParams.delete('tema');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* navegador antigo: o filtro funciona sem mudar o endereço */ }
  };

  chips.addEventListener('click', function (ev) {
    var b = ev.target.closest('.blog-chip');
    if (!b) return;
    var tema = b.getAttribute('data-tema');
    aplicar(tema, true);
    if (window.umami && window.umami.track) window.umami.track('blog-filtro', { tema: tema || 'todos' });
  });

  barra.hidden = false;
  var inicial = '';
  try { inicial = new URL(location.href).searchParams.get('tema') || ''; } catch (e) { /* sem filtro inicial */ }
  aplicar(inicial, false);
})();
