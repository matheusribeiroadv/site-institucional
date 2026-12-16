# Coloca o quadro "Receba os próximos artigos por e-mail" (assinatura da newsletter) nas páginas do blog.
#   - artigos (public/blog/*.html, menos o index): antes do aviso de conformidade;
#   - página do blog (public/blog/index.html): depois da lista de artigos, antes do rodapé.
# Também inclui o newsletter.js. Rodar de novo não duplica (procura o marcador "nl-box").
# uso: python tools/email/quadro-newsletter.py   (na raiz do repositório)
import glob, os, re

ENDPOINT = 'https://script.google.com/macros/s/AKfycbyIfAYX5WQtevoxn0p5XfBj0ux3AWceVtx-pcWZu2dNZunaXKashESYiKJ-AiGBnULT/exec'
SITEKEY = '0x4AAAAAAGFkToVBvD-7HpxT'
# IGUAL a TEXTOS.n1.newsletter em tools/apps-script/ebook-cadastro.gs (prova do consentimento)
ACEITE = ('Quero receber os novos artigos do blog por e-mail e concordo com o uso do meu nome e e-mail para isso, '
          'conforme a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.')


def quadro(origem, p, compacto):
    cls = 'nl-box nl-box--compacto' if compacto else 'nl-box'
    h = 'h2' if compacto else 'h3'
    intro = ('Um e-mail a cada artigo novo, só com conteúdo informativo.' if compacto else
             'Um e-mail a cada artigo novo sobre crédito rural e dívidas do produtor. '
             'Só conteúdo informativo. Cancele quando quiser.')
    return f'''<!-- Assinatura da newsletter (newsletter.js → planilha do guia, tipo "newsletter"; texto da caixa = TEXTOS.n1 do script) -->
      <aside class="{cls}" hidden data-origem="{origem}" aria-labelledby="{p}Titulo">
        <div class="nl-intro">
          <span class="post-tag">Newsletter</span>
          <{h} class="nl-titulo" id="{p}Titulo">Receba os próximos artigos por e-mail</{h}>
          <p>{intro}</p>
        </div>
        <form class="lead-form nl-form" method="post" novalidate data-endpoint="{ENDPOINT}" data-turnstile="{SITEKEY}" data-textos="n1">
          <input type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0" />
          <div class="lead-grid">
            <div class="field">
              <label for="{p}Nome">Nome</label>
              <input id="{p}Nome" name="nome" type="text" autocomplete="name" required maxlength="120" placeholder="Seu nome" aria-describedby="{p}NomeErro" />
              <span class="field-error" id="{p}NomeErro"></span>
            </div>
            <div class="field">
              <label for="{p}Email">E-mail</label>
              <input id="{p}Email" name="email" type="email" inputmode="email" autocomplete="email" required maxlength="254" placeholder="seuemail@exemplo.com" aria-describedby="{p}EmailErro" />
              <span class="field-error" id="{p}EmailErro"></span>
            </div>
          </div>
          <div class="field eb-field nl-aceite">
            <label class="eb-check">
              <input type="checkbox" name="aceite" required aria-describedby="{p}AceiteErro" />
              <span>{ACEITE}</span>
            </label>
            <span class="field-error" id="{p}AceiteErro"></span>
          </div>
          <div class="nl-captcha"></div>
          <button type="submit" class="btn btn-primary lead-submit">Assinar a newsletter</button>
          <p class="lead-status" role="status" aria-live="polite"></p>
        </form>
        <div class="nl-pronto" hidden>
          <p class="nl-pronto-titulo" tabindex="-1">Inscrição confirmada.</p>
          <p>Você vai receber um e-mail a cada artigo novo do blog.</p>
          <p class="nl-pronto-email" hidden>Enviamos uma mensagem de boas-vindas para o seu e-mail. Se não chegar em alguns minutos, confira a caixa de spam.</p>
        </div>
      </aside>
'''


SCRIPT = '<script src="/assets/js/pages.js"></script>'
for f in sorted(glob.glob('public/blog/*.html')):
    s = open(f, encoding='utf-8').read()
    if 'nl-box' in s:
        print('já tem:', f); continue
    if os.path.basename(f) == 'index.html':
        ancora = '  </main>'   # depois da lista de artigos, antes do rodapé
        assert s.count(ancora) == 1, f
        bloco = quadro('blog', 'nlb', False).replace('class="nl-box"', 'class="nl-box nl-box--blog"')
        s = s.replace(ancora, '    ' + bloco.strip().replace('\n      ', '\n    ') + '\n' + ancora, 1)
    else:
        ancora = '      <!-- Aviso de conformidade -->'
        assert s.count(ancora) == 1, f
        s = s.replace(ancora, '      ' + quadro('artigo', 'nl', False).strip() + '\n\n' + ancora, 1)
    assert s.count(SCRIPT) == 1, f
    if '/assets/js/newsletter.js' not in s:   # a página copiada de outro artigo já pode trazer o script
        s = s.replace(SCRIPT, SCRIPT + '\n  <script src="/assets/js/newsletter.js" defer></script>', 1)
    open(f, 'w', encoding='utf-8', newline='').write(s)
    print('ok:', f)
