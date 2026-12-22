# Gera as páginas de perfil da equipe: public/equipe/<slug>.html + imagem de compartilhamento
# (public/assets/img/equipe/og/<slug>.jpg, 1200x630).
#
# uso (na raiz do projeto): python tools/equipe/perfis.py
#
# - Os dados de cada pessoa ficam na lista PESSOAS abaixo. Para incluir alguém: copie um bloco,
#   preencha e rode de novo. Depois inclua o link "Ver perfil" no card (public/index.html) e a URL
#   no sitemap.xml. O bloco "Conheça também" de cada perfil lista os outros perfis automaticamente.
# - Cabeçalho, menu e rodapé são copiados de um artigo do blog (MODELO), para ficarem iguais ao site.
# - Regras da OAB (Provimento 205/2021): só fatos verificáveis (formação, registros, áreas, tempo de
#   atuação). Nada de casos ganhos, valores, nomes de clientes, "o melhor", "referência" ou promessa
#   de resultado. "Especialista" só para quem tem o título de especialização.
#
# Desenho da página (16/12/2026), a partir de guias de páginas de perfil de advogados:
# - topo com foto, nome completo, cargo, registro e contato (ninguém precisa voltar à página de contato);
# - texto corrido antes das listas; registros e formação numa "placa" de bronze ao lado (ficha);
# - "Conheça também" no fim, para seguir para outro perfil;
# - a foto do card do carrossel cresce até o retrato do perfil (View Transitions, assets/js/transicoes.js).
import html, json, re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
PUB = RAIZ / "public"
MODELO = PUB / "blog" / "laudo-frustracao-safra-prorrogacao.html"
FONTES = RAIZ / "drafts" / "ebook-correcao" / "fontes"   # Cormorant Garamond e Josefin Sans (Google Fonts)
SITE = "https://matheusribeiroadv.com.br"
WA = "https://wa.me/556294645739?text=Ol%C3%A1%2C%20gostaria%20de%20falar%20com%20a%20equipe%20do%20escrit%C3%B3rio."

PESSOAS = [
    {
        "slug": "lorena-posse",
        "nome": "Lorena Posse",                              # nome curto: card do carrossel, trilha, "Conheça também"
        "nome_completo": "Lorena Posse de Campos Martins",   # título da página e dados estruturados
        "foto": "lorena",
        "cargo": "Advogada · Coordenadora Jurídica",         # imagem de compartilhamento (quebra no "·")
        "cargo_frase": "Advogada e Coordenadora Jurídica",    # abaixo do nome, no perfil
        "cargo_curto": "Coordenadora Jurídica",               # jobTitle (dados estruturados) e "Conheça também"
        "registros": [("OAB/GO", "34.729")],
        "resumo": "Coordena a área jurídica do MRA Advogados &amp; Associados, com atuação focada em estratégia, "
                  "eficiência e segurança jurídica.",
        "descricao": "Lorena Posse de Campos Martins, Advogada (OAB/GO 34.729) e Coordenadora Jurídica do MRA Advogados "
                     "& Associados. Pós-graduada em Direito Civil e Processo Civil e em Direito do Trabalho e Processo do Trabalho.",
        "areas": ["Cível", "Empresarial", "Societária", "Imobiliária", "Contratual", "Trabalhista"],
        "experiencia": "<p>Atuação em contencioso estratégico, consultoria e gestão jurídica.</p>",
        "escritorio": "<p>Coordena a equipe jurídica e o acompanhamento dos casos do escritório, que atua no Direito "
                      "Bancário do Agronegócio.</p>",
        # ficha: (rótulo, [(linha principal, detalhe)]); detalhe = estado (registros) ou instituição/ano/situação (formação)
        "ficha": [
            ("Registro", [("OAB/GO 34.729", "")]),
            ("Formação", [("Graduação em Direito", "Universidade Salgado de Oliveira · 2010"),
                          ("Pós-Graduação em Direito do Trabalho e Processo do Trabalho", "LFG · 2016"),
                          ("Pós-Graduação em Direito Civil e Processo Civil", "IPOG · 2022")]),
        ],
        "knowsAbout": ["Direito Civil", "Processo Civil", "Direito do Trabalho", "Direito Empresarial",
                       "Direito Societário", "Direito Imobiliário", "Contratos"],
        "credenciais": ["Pós-Graduação em Direito Civil e Processo Civil",
                        "Pós-Graduação em Direito do Trabalho e Processo do Trabalho"],
    },
    {
        "slug": "nayon-mike",
        "nome": "Nayon Mike",
        "nome_completo": "Nayon Mike Leite de Oliveira",
        "foto": "mike-2",
        "cargo": "Advogado",
        "cargo_frase": "Advogado",
        "cargo_curto": "Advogado",
        "registros": [("OAB/GO", "77.035")],
        "resumo": "Experiência em Direito Civil, do Agronegócio, Bancário e do Consumidor, na consultoria jurídica e no "
                  "contencioso, com passagem pela conciliação judicial no TJGO.",
        "descricao": "Nayon Mike Leite de Oliveira, Advogado (OAB/GO 77.035) do MRA Advogados & Associados. Graduado em "
                     "Direito pela PUC Goiás, com distinção Magna Cum Laude. Atuou como Conciliador Judicial do TJGO.",
        "areas": ["Cível", "Agronegócio", "Bancário", "Consumidor", "Resolução Consensual de Conflitos"],
        "experiencia": "<p>Atuou como Conciliador Judicial do Tribunal de Justiça do Estado de Goiás (TJGO), com "
                       "experiência em resolução consensual de conflitos.</p>\n"
                       "            <p>Tem experiência em consultoria jurídica e contencioso nas áreas de Direito Civil, do "
                       "Agronegócio, Bancário e do Consumidor, com atuação voltada a soluções estratégicas e eficientes.</p>",
        "escritorio": "<p>Atua na defesa de produtores rurais no Direito Bancário do Agronegócio, em revisões de contratos "
                      "e no reequilíbrio de dívidas rurais.</p>",
        "ficha": [
            ("Registro", [("OAB/GO 77.035", "")]),
            ("Formação", [("Graduação em Direito", "PUC Goiás · 2023 · Magna Cum Laude")]),
        ],
        "knowsAbout": ["Direito Civil", "Direito do Agronegócio", "Direito Bancário", "Direito do Consumidor",
                       "Conciliação"],
        "credenciais": ["Graduação em Direito"],
    },
    {
        "slug": "vitor-hugo",
        "nome": "Vitor Hugo",
        "nome_completo": "Vitor Hugo Gonzaga de Lima",
        "foto": "vitor-2",
        "cargo": "Advogado",
        "cargo_frase": "Advogado",
        "cargo_curto": "Advogado",
        "registros": [("OAB/GO", "57.030")],
        "resumo": "Atuação em contencioso e consultivo nas áreas Agrária, Bancária, Empresarial, Cível e Imobiliária, "
                  "com foco na prorrogação e no alongamento de dívidas de crédito rural.",
        "descricao": "Vitor Hugo Gonzaga de Lima, Advogado (OAB/GO 57.030) do MRA Advogados & Associados. Contencioso e "
                     "consultivo em Direito Agrário, Bancário, Empresarial e Cível; prorrogação e alongamento de crédito rural.",
        "areas": ["Agrário", "Bancário", "Empresarial", "Cível", "Família e Sucessões", "Imobiliário", "Consumidor"],
        "experiencia": "<p>Atua no contencioso e no consultivo, com foco na preservação do patrimônio dos clientes e na "
                       "segurança dos seus negócios.</p>\n"
                       "            <p>Desenvolve teses e redige e revisa peças processuais em todas as instâncias, de "
                       "petições iniciais e manifestações a recursos, e despacha memoriais com magistrados de primeiro e "
                       "segundo graus.</p>",
        "escritorio": "<p>Desenvolve e conduz as ações de prorrogação e alongamento de crédito rural, estruturando com o "
                      "produtor as formas e os prazos de pagamento das cédulas.</p>\n"
                      "            <p>Leia no blog: <a href=\"/blog/banco-pode-negar-prorrogacao-divida-rural\">O banco pode "
                      "negar a prorrogação da minha dívida rural?</a></p>",
        "ficha": [
            ("Registro", [("OAB/GO 57.030", "")]),
            ("Formação", [("Graduação em Direito", "Faculdade Cambury · 2013"),
                          ("Pós-Graduação em Direito Ambiental, Agronegócio e ESG", "Em andamento")]),
        ],
        "knowsAbout": ["Direito Agrário", "Direito Bancário", "Crédito Rural", "Prorrogação de dívida rural",
                       "Direito Empresarial", "Direito Civil", "Direito Imobiliário", "Direito do Consumidor"],
        "credenciais": ["Graduação em Direito"],
    },
    {
        "slug": "mayson-cardoso",
        "nome": "Mayson Cardoso",
        "nome_completo": "Mayson de Sena Cardoso",
        "foto": "mayson-2",
        "cargo": "Advogado",
        "cargo_frase": "Advogado",
        "cargo_curto": "Advogado",
        "registros": [("OAB/AP", "4.272")],
        "resumo": "Experiência em Direito Civil, Bancário, Imobiliário, do Consumidor e do Agronegócio, com passagem "
                  "pela assessoria jurídica do setor público.",
        "descricao": "Mayson de Sena Cardoso, Advogado (OAB/AP 4.272) do MRA Advogados & Associados. Experiência em "
                     "Direito Civil, Bancário, Imobiliário, do Consumidor e do Agronegócio.",
        "areas": ["Cível", "Família e Sucessões", "Bancário", "Agronegócio", "Imobiliário", "Consumidor"],
        "experiencia": "<p>Atuou como Assessor Jurídico da Prefeitura Municipal de Laranjal do Jari (AP), na elaboração "
                       "de pareceres jurídicos e de minutas de projetos de lei.</p>\n"
                       "            <p>Tem experiência em gestão de escritórios, audiências, negociação de acordos e "
                       "consultoria jurídica.</p>",
        "escritorio": "<p>Atua na defesa de produtores rurais no Direito Bancário do Agronegócio, em revisões de contratos "
                      "e na renegociação de dívidas rurais.</p>",
        "ficha": [
            ("Registro", [("OAB/AP 4.272", "")]),
            ("Formação", [("Graduação em Direito", "Faculdade Estácio de Macapá (Seama) · 2018"),
                          ("Pós-Graduação em Reforma Tributária", "Em andamento")]),
        ],
        "knowsAbout": ["Direito Civil", "Direito de Família e Sucessões", "Direito Bancário", "Direito do Agronegócio",
                       "Direito Imobiliário", "Direito do Consumidor"],
        "credenciais": ["Graduação em Direito"],
    },
    {
        "slug": "nader-shibli",
        "nome": "Nader Shibli",
        "nome_completo": "Nader Nunes de Oliveira Shibli",
        "foto": "nader",
        "cargo": "Engenheiro Agrônomo · Tecnólogo em Gestão Ambiental",
        "cargo_frase": "Engenheiro Agrônomo e Tecnólogo em Gestão Ambiental",
        "cargo_curto": "Engenheiro Agrônomo",
        "registros": [("CREA-GO", "1021528064D")],
        "resumo": "Experiência nas áreas agrícola e ambiental, com foco em tecnologia, gestão e eficiência no agronegócio.",
        "descricao": "Nader Nunes de Oliveira Shibli, Engenheiro Agrônomo (CREA-GO 1021528064D) e Tecnólogo em Gestão "
                     "Ambiental do MRA Advogados & Associados, responsável pelos laudos periciais agronômicos do escritório.",
        "areas": ["Laudos Periciais Agronômicos", "Monitoramento e Auditoria de Lavouras", "Avaliações Fitossanitárias",
                  "Sensoriamento Remoto", "Licenciamento Ambiental", "Consultoria Técnica"],
        "experiencia": "<p>Na safra 2025/2026, atuou como Auditor e Monitor Agrícola, no monitoramento de lavouras, na "
                       "auditoria e no acompanhamento de operações agrícolas, em avaliações fitossanitárias e na coleta e "
                       "conferência de dados em campo.</p>\n"
                       "            <p>Entre 2014 e 2024, trabalhou na Secretaria Municipal de Meio Ambiente de Pontalina "
                       "(GO), em licenciamento, fiscalização, diagnósticos e monitoramento de fauna e flora, e na elaboração "
                       "de pareceres, laudos e documentos técnicos. Tem também experiência em consultoria ambiental, com "
                       "projetos e processos de licenciamento.</p>\n"
                       "            <p>Possui qualificação em sensoriamento remoto e análise de imagens, com capacitação no "
                       "uso de drones para monitoramento de áreas agropecuárias, além de QGIS, GPS e cartografia.</p>",
        "escritorio": "<p>É o Engenheiro Agrônomo responsável pelos laudos periciais agronômicos do escritório, usados nos "
                      "pedidos de prorrogação e de reestruturação de dívidas rurais com base no Manual de Crédito Rural, "
                      "como os laudos de frustração de safra e de incapacidade temporária de pagamento.</p>\n"
                      "            <p>Em cada laudo, caracteriza as áreas de produção, compara a produção prevista com a "
                      "obtida, analisa os dados climáticos do INMET e as imagens de satélite das lavouras e avalia a "
                      "capacidade de pagamento do produtor.</p>\n"
                      "            <p>Leia no blog: <a href=\"/blog/laudo-frustracao-safra-prorrogacao\">Laudo de frustração "
                      "de safra: como comprovar a perda e pedir a prorrogação da dívida rural</a>.</p>",
        "ficha": [
            ("Registros", [("CREA-GO nº 1021528064D-GO", "Goiás"),
                           ("Visto nº 63578", "Mato Grosso"),
                           ("Registro Regional nº 493766", "Minas Gerais"),
                           ("Registro Regional nº 995830", "Pará"),
                           ("Registro Regional nº 345877", "Tocantins")]),
            ("Formação", [("Engenharia Agronômica", "UNOPAR, Morrinhos (GO) · 2025"),
                          ("Tecnologia em Gestão Ambiental", "UNICERRADO, Goiatuba (GO) · 2013")]),
        ],
        "knowsAbout": ["Agronomia", "Gestão ambiental", "Licenciamento ambiental", "Monitoramento de lavouras",
                       "Sensoriamento remoto", "Drones agrícolas", "Laudos técnicos agronômicos"],
        "credenciais": ["Engenharia Agronômica", "Tecnologia em Gestão Ambiental"],
    },
    {
        "slug": "caio-henrique",
        "nome": "Caio Henrique",
        "nome_completo": "Caio Henrique Lima de Andrade",
        "foto": "caio",
        "cargo": "Analista de Dados e Inteligência Artificial",
        "cargo_frase": "Analista de Dados e Inteligência Artificial",
        "cargo_curto": "Analista de Dados e IA",
        "registros": [],
        "resumo": "Aplica Ciência de Dados e Inteligência Artificial à rotina jurídica do escritório, da automação de "
                  "processos aos relatórios que apoiam as decisões da equipe.",
        "descricao": "Caio Henrique Lima de Andrade, Analista de Dados e IA do MRA Advogados & Associados. Graduado em "
                     "Ciência de Dados e Inteligência Artificial pela PUC Goiás, com mérito Summa Cum Laude.",
        "areas": ["Análise de Dados", "Inteligência Artificial Aplicada", "Automação de Processos",
                  "IA Generativa e LLMs", "Visão Computacional", "Business Intelligence"],
        "experiencia": "<p>Foi Estagiário em Análise de Dados na TV Anhanguera, onde preparava os relatórios de audiência "
                       "em tempo real usados pela equipe de programação e cuidava dos dados consolidados da grade. Também "
                       "liderou a parte técnica de um projeto para ajustar os horários das chamadas promocionais ao perfil "
                       "do público.</p>\n"
                       "            <p>Na graduação, participou de projetos de visão computacional, com a detecção de placas "
                       "de trânsito em imagens de câmera veicular, e de previsão de eventos extremos de clima espacial com "
                       "dados da NASA e da NOAA, apresentado no X Congresso de Ciência, Tecnologia e Inovação da PUC Goiás. "
                       "Os projetos estão no <a href=\"https://github.com/CaioHenri99\" target=\"_blank\" rel=\"noopener\">"
                       "GitHub</a>.</p>",
        "escritorio": "<p>Desde maio de 2026, desenvolve as soluções de dados e de Inteligência Artificial usadas na "
                      "rotina jurídica do escritório: automatiza etapas repetitivas, organiza as informações dos casos e "
                      "monta os relatórios que ajudam a equipe a acompanhar o andamento do trabalho.</p>\n"
                      "            <p>Também apoia a parte técnica dos laudos agronômicos, com o tratamento das imagens de "
                      "satélite das lavouras, e cuida do site e das ferramentas digitais do escritório.</p>",
        "ficha": [
            ("Formação", [("Graduação em Ciência de Dados e Inteligência Artificial", "PUC Goiás · 2026 · Summa Cum Laude")]),
            ("Perfis", [('<a href="https://www.linkedin.com/in/caio-henrique7" target="_blank" rel="noopener">LinkedIn</a>', ""),
                        ('<a href="https://github.com/CaioHenri99" target="_blank" rel="noopener">GitHub</a>', "")]),
        ],
        "sameAs": ["https://www.linkedin.com/in/caio-henrique7", "https://github.com/CaioHenri99"],
        "knowsAbout": ["Ciência de Dados", "Inteligência Artificial", "Machine Learning", "IA Generativa",
                       "Visão Computacional", "Automação de Processos", "Business Intelligence", "Python", "SQL"],
        "credenciais": ["Graduação em Ciência de Dados e Inteligência Artificial"],
    },
    {
        "slug": "everton-geroletti",
        "nome": "Everton Geroletti",
        "nome_completo": "Everton Cláudio dos Santos Geroletti",
        "foto": "everton-2",
        "cargo": "Gestão de Atendimento",
        "cargo_frase": "Gestão de Atendimento e Relacionamento com Clientes",
        "cargo_curto": "Gestão de Atendimento",
        "registros": [],
        "resumo": "Faz o primeiro atendimento de quem procura o escritório e acompanha o contato com os clientes.",
        "descricao": "Everton Cláudio dos Santos Geroletti, responsável pelo atendimento e pelo relacionamento com os clientes do MRA "
                     "Advogados & Associados.",
        "areas": ["Gestão de Equipes", "Estruturação de Processos", "Atendimento", "Negociação",
                  "Relacionamento com Clientes"],
        "experiencia": "<p>Tem experiência em gestão comercial e desenvolvimento de negócios no segmento jurídico, com "
                       "liderança de equipes, estruturação de processos de atendimento e negociação.</p>",
        "escritorio": "<p>É quem conversa primeiro com o produtor que procura o escritório: entende a situação, reúne as "
                      "primeiras informações e os documentos e encaminha o caso para a equipe jurídica.</p>\n"
                      "            <p>Depois, acompanha o contato com os clientes ao longo do trabalho, para que saibam "
                      "com quem falar e em que pé está o atendimento.</p>",
        "ficha": [],
        "knowsAbout": ["Atendimento ao cliente", "Gestão de equipes", "Processos de atendimento", "Negociação"],
        "credenciais": [],
    },
    {
        "slug": "fabio-domingos",
        "nome": "Fábio Domingos",
        "nome_completo": "Fábio Domingos Brito de Oliveira",
        "foto": "fabio",
        "cargo": "Marketing Digital · Social Media · Filmmaker",
        "cargo_frase": "Marketing Digital, Social Media e Filmmaker",
        "cargo_curto": "Marketing Digital",
        "registros": [],
        "resumo": "Experiência em produção audiovisual e marketing digital, com foco em levar informação jurídica clara "
                  "ao produtor rural.",
        "descricao": "Fábio Domingos Brito de Oliveira, Marketing Digital, Social Media e Filmmaker do MRA Advogados & "
                     "Associados, responsável pela produção de conteúdo do escritório.",
        "areas": ["Marketing Digital", "Gestão de Redes Sociais", "Captação de Vídeo", "Edição de Vídeo",
                  "Criação de Conteúdo", "Design para Redes Sociais"],
        "experiencia": "<p>Desde 2023, atua como filmmaker e na edição de vídeos, da captação das imagens à finalização "
                       "do material para as redes sociais.</p>\n"
                       "            <p>Reúne audiovisual, design e redes sociais no mesmo trabalho, o que mantém a "
                       "identidade visual e a linguagem alinhadas em cada publicação.</p>",
        "escritorio": "<p>É responsável pela produção de conteúdo do MRA Advogados &amp; Associados, incluindo vídeos, "
                      "carrosséis, campanhas e comunicados aos clientes.</p>\n"
                      "            <p>Ao lado da equipe jurídica, transforma temas como crédito rural, prorrogação e "
                      "reestruturação de dívidas em conteúdo acessível para quem vive do agronegócio.</p>",
        "ficha": [],
        "knowsAbout": ["Marketing digital", "Redes sociais", "Produção audiovisual", "Edição de vídeo",
                       "Criação de conteúdo", "Design para redes sociais"],
        "credenciais": [],
    },
]

ICONE_WA = ('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2'
            'C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.004c5.46 0 '
            '9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.02zM12.05 20.15h-.004a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82'
            '.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 5.82 2.42 8.18 8.18 0 0 1 '
            '2.41 5.83c0 4.55-3.7 8.24-8.24 8.24z"/></svg>')


def pedacos_do_modelo():
    s = MODELO.read_text(encoding="utf-8")
    head_comum = s[s.index('  <link rel="icon"'):s.index('  <!-- Dados estruturados')]
    umami = s[s.index('  <!-- Analytics'):s.index('</head>')]
    topo = s[s.index('<body'):s.index('  <main')]
    rodape = s[s.index('  <!-- Footer -->'):s.index('  <!-- Botão flutuante do WhatsApp -->')]
    flutuante = s[s.index('  <!-- Botão flutuante do WhatsApp -->'):s.index('  <script src="/assets/js/pages.js">')]
    flutuante = re.sub(r'https://wa\.me/556294645739\?text=[^"]+', WA, flutuante)
    topo = topo.replace('<body class="blog-page">', '<body class="blog-page perfil-page">')
    return head_comum, umami, topo, rodape, flutuante


def completo(p):
    return p.get("nome_completo", p["nome"])


def ld(p):
    url = f"{SITE}/equipe/{p['slug']}"
    pessoa = {
        "@type": "Person",
        "name": completo(p),
        "jobTitle": p["cargo_curto"],
        "image": f"{SITE}/assets/img/equipe/{p['foto']}.webp",
        "url": url,
        "worksFor": {"@type": "LegalService", "name": "MRA Advogados & Associados", "url": f"{SITE}/"},
        "knowsAbout": p["knowsAbout"],
    }
    if p["credenciais"]:
        pessoa["hasCredential"] = [{"@type": "EducationalOccupationalCredential", "name": c} for c in p["credenciais"]]
    if completo(p) != p["nome"]:
        pessoa["alternateName"] = p["nome"]
    if p.get("sameAs"):
        pessoa["sameAs"] = p["sameAs"]
    perfil = {"@context": "https://schema.org", "@type": "ProfilePage", "url": url, "inLanguage": "pt-BR",
              "mainEntity": pessoa}
    trilha = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Início", "item": f"{SITE}/"},
        {"@type": "ListItem", "position": 2, "name": "Quem somos", "item": f"{SITE}/#equipe"},
        {"@type": "ListItem", "position": 3, "name": p["nome"]}]}
    bloco = lambda o: '  <script type="application/ld+json">\n  ' + json.dumps(o, ensure_ascii=False, indent=2).replace('\n', '\n  ') + '\n  </script>\n'
    return bloco(perfil) + bloco(trilha)


def ficha(p):
    grupos = []
    for rotulo, itens in p["ficha"]:
        # detalhe: nos registros é o estado (acima do número); na formação, instituição, ano ou situação (abaixo)
        acima = rotulo.startswith("Registro")
        lis = "\n".join(
            f'                  <li>{f"<small>{det}</small>" if det and acima else ""}{txt}'
            f'{f"<small class=\"abaixo\">{det}</small>" if det and not acima else ""}</li>' for txt, det in itens)
        grupos.append(f'''              <div class="perfil-ficha-grupo">
                <dt>{rotulo}</dt>
                <dd><ul>
{lis}
                </ul></dd>
              </div>''')
    return "\n".join(grupos)


def aside_ficha(p):
    # pessoa sem registro nem formação informados: a página fica sem a placa lateral (uma coluna)
    if not p["ficha"]:
        return ""
    return f'''
          <aside class="perfil-ficha" aria-labelledby="fichaTitulo">
            <h2 class="sr-only" id="fichaTitulo">Registro e formação</h2>
            <dl>
{ficha(p)}
            </dl>
          </aside>
'''


def outros(p):
    itens = []
    for o in PESSOAS:
        if o is p:
            continue
        itens.append(f'''          <li class="perfil-mini"><a href="/equipe/{o['slug']}">
            <img src="/assets/img/equipe/{o['foto']}.webp" width="788" height="1400" alt="" loading="lazy" decoding="async" />
            <span><strong>{o['nome']}</strong>{o['cargo_curto']}</span>
          </a></li>''')
    return "\n".join(itens)


def pagina(p, pecas):
    head_comum, umami, topo, rodape, flutuante = pecas
    url = f"{SITE}/equipe/{p['slug']}"
    titulo = f"{completo(p)}, {p['cargo_curto']}"
    desc = html.escape(p["descricao"])
    chips = "".join(f'<span class="perfil-registro">{a} {n}</span>' for a, n in p["registros"])
    areas = "".join(f"<li>{a}</li>" for a in p["areas"])
    curto = p["slug"].split("-")[0]
    return f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{titulo} — MRA Advogados &amp; Associados</title>
  <meta name="description" content="{desc}" />
  <link rel="canonical" href="{url}" />

  <!-- Open Graph -->
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="{completo(p)} · MRA Advogados &amp; Associados" />
  <meta property="og:description" content="{html.escape(p['cargo_frase'])}" />
  <meta property="og:url" content="{url}" />
  <meta property="og:image" content="{SITE}/assets/img/equipe/og/{p['slug']}.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:locale" content="pt_BR" />
  <meta name="twitter:card" content="summary_large_image" />

{head_comum}  <!-- Dados estruturados: perfil e trilha de navegação -->
{ld(p)}
{umami}</head>
{topo}  <main class="blog-main" id="conteudo" tabindex="-1">
    <article class="perfil">
      <div class="perfil-wrap">
        <nav class="breadcrumb" aria-label="Trilha de navegação">
          <a href="/">Início</a><span>›</span><a href="/#equipe">Quem somos</a><span>›</span><strong>{p['nome']}</strong>
        </nav>

        <header class="perfil-head">
          <div class="perfil-foto">
            <img src="/assets/img/equipe/{p['foto']}.webp" width="788" height="1400" alt="{completo(p)}" fetchpriority="high" />
          </div>
          <div class="perfil-txt">
            <h1 class="perfil-nome">{completo(p)}</h1>
            <p class="perfil-cargo">{p['cargo_frase']}</p>
{f'            <div class="perfil-chips">{chips}</div>{chr(10)}' if chips else ''}            <p class="perfil-resumo">{p['resumo']}</p>
            <div class="perfil-acoes">
              <a href="{WA}" class="btn btn-primary" target="_blank" rel="noopener" data-umami-event="perfil-{curto}-whatsapp">{ICONE_WA}Fale com a equipe</a>
              <a href="/#equipe" class="perfil-link">Toda a equipe</a>
            </div>
          </div>
        </header>

        <div class="perfil-corpo{'' if p['ficha'] else ' sem-ficha'}">
          <div class="article-body">
            <h2>Experiência</h2>
            <ul class="perfil-areas" aria-label="Áreas de experiência">{areas}</ul>
            {p['experiencia']}

            <h2>No escritório</h2>
            {p['escritorio']}
          </div>
{aside_ficha(p)}        </div>

        <section class="perfil-mais" aria-labelledby="maisTitulo">
          <div class="perfil-mais-cab">
            <h2 id="maisTitulo">Conheça também</h2>
            <a href="/#equipe" class="perfil-link">Toda a equipe</a>
          </div>
          <ul>
{outros(p)}
          </ul>
        </section>
      </div>
    </article>
  </main>

{rodape}{flutuante}  <script src="/assets/js/pages.js"></script>
</body>
</html>
'''


def fonte(nome, tam):
    return ImageFont.truetype(str(FONTES / nome), tam)


def imagem_og(p):
    """1200x630: foto à esquerda, nome e cargo à direita, no marrom do site."""
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (33, 24, 17))
    foto = Image.open(PUB / "assets/img/equipe" / f"{p['foto']}.webp").convert("RGB")
    fw = round(H * 4 / 5)                                   # recorte 4:5 da foto (rosto no terço de cima)
    fh_src = round(foto.width * 5 / 4)
    top = round(foto.height * 0.34 - fh_src * 0.30)
    top = max(0, min(top, foto.height - fh_src))
    foto = foto.crop((0, top, foto.width, top + fh_src)).resize((fw, H), Image.LANCZOS)
    img.paste(foto, (0, 0))
    d = ImageDraw.Draw(img)
    x = fw + 64
    cobre, creme = (220, 193, 162), (243, 238, 230)
    d.text((x, 150), "NOSSA EQUIPE", font=fonte("Josefin_Sans_600.ttf", 22), fill=cobre)
    # nome completo: em uma linha se couber a partir de 60px; senão em duas
    nome, larg = completo(p), W - x - 56
    tam = 78
    while tam > 60 and fonte("Cormorant_Garamond_600.ttf", tam).getlength(nome) > larg:
        tam -= 2
    fn = fonte("Cormorant_Garamond_600.ttf", tam)
    if fn.getlength(nome) <= larg:
        nomes = [nome]
    else:
        tam = 64; fn = fonte("Cormorant_Garamond_600.ttf", tam)
        w = nome.split(); corte = max(i for i in range(1, len(w)) if fn.getlength(" ".join(w[:i])) <= larg)
        nomes = [" ".join(w[:corte]), " ".join(w[corte:])]
    yn = 190
    for ln in nomes:
        d.text((x, yn), ln, font=fn, fill=creme); yn += round(tam * 1.05)
    # cargo em até 2 linhas, quebrando de preferência no "·"
    f = fonte("Josefin_Sans_400.ttf", 28)
    linhas, atual = [], ""
    for parte in [t.strip() for t in p["cargo"].split("·")]:
        teste = (atual + " · " + parte) if atual else parte
        if f.getlength(teste) > W - x - 56 and atual:
            linhas.append(atual); atual = parte
        else:
            atual = teste
    linhas.append(atual)
    y = yn + 14
    for ln in linhas:
        d.text((x, y), ln, font=f, fill=cobre); y += 40
    reg = "   ".join(f"{a} {n}" for a, n in p["registros"])
    d.text((x, y + 26), reg, font=fonte("Josefin_Sans_400.ttf", 24), fill=(200, 190, 178))
    d.line((x, H - 110, W - 56, H - 110), fill=(129, 83, 47), width=1)
    d.text((x, H - 90), "MRA Advogados & Associados", font=fonte("Cormorant_Garamond_600.ttf", 32), fill=creme)
    saida = PUB / "assets/img/equipe/og" / f"{p['slug']}.jpg"
    saida.parent.mkdir(exist_ok=True)
    img.save(saida, "JPEG", quality=86, optimize=True, progressive=True)


if __name__ == "__main__":
    pecas = pedacos_do_modelo()
    (PUB / "equipe").mkdir(exist_ok=True)
    for p in PESSOAS:
        (PUB / "equipe" / f"{p['slug']}.html").write_text(pagina(p, pecas), encoding="utf-8", newline="\n")
        imagem_og(p)
        print("ok:", p["slug"])
