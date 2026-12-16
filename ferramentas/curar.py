#!/usr/bin/env python3
"""Passa as fichas pesquisadas (notas/paises, fora do git) para ferramentas/paises com as regras de curadoria:
a fonte exibida é sempre a autoridade eleitoral; sai o que a pesquisa não confirmou. Uso: curar.py [PAÍS ...]"""
import json, pathlib, sys
R = pathlib.Path(__file__).resolve().parent; D = R.parent/'notas/paises'
AUTORIDADE = {'FI': 'https://vaalit.fi/', 'SE': 'https://www.val.se/', 'NO': 'https://www.valg.no/', 'DK': 'https://www.valg.im.dk/', 'PL': 'https://pkw.gov.pl/', 'CZ': 'https://volby.gov.cz/', 'RO': 'https://www.roaep.ro/', 'GR': 'https://www.ypes.gr/',
 'PT': 'https://www.cne.pt/', 'ES': 'https://www.juntaelectoralcentral.es/', 'FR': 'https://www.elections.interieur.gouv.fr/', 'DE': 'https://www.bundeswahlleiterin.de/', 'IT': 'https://dait.interno.gov.it/elezioni', 'GB': 'https://www.electoralcommission.org.uk/', 'IE': 'https://www.electoralcommission.ie/', 'NL': 'https://www.kiesraad.nl/',
 'US': 'https://www.usa.gov/voting-and-elections', 'CA': 'https://www.elections.ca/', 'MX': 'https://www.ine.mx/', 'AR': 'https://www.argentina.gob.ar/dine', 'CL': 'https://www.servel.cl/', 'CO': 'https://www.registraduria.gov.co/', 'PE': 'https://www.onpe.gob.pe/', 'UY': 'https://www.gub.uy/corte-electoral/',
 'IN': 'https://www.eci.gov.in/', 'ID': 'https://www.kpu.go.id/', 'PH': 'https://comelec.gov.ph/', 'JP': 'https://www.soumu.go.jp/senkyo/', 'KR': 'https://www.nec.go.kr/', 'AU': 'https://www.aec.gov.au/', 'NZ': 'https://elections.nz/', 'ZA': 'https://www.elections.org.za/', 'VE': 'https://www.cne.gob.ve/', 'GW': 'http://cne.gw/'}
# referendo cuja cédula a pesquisa não confirmou ser sim ou não
SEM_REFERENDO = {'FI', 'SE', 'NO', 'CZ', 'RO', 'GR', 'PE', 'UY'}
# regra de celular ou papel que era dedução, ou lida só na imprensa ou em fonte municipal
SO_DEDUCAO = {'NL': 'celular', 'FR': 'anotacao', 'ZA': 'celular', 'AU': 'anotacao', 'PH': 'anotacao', 'JP': 'anotacao', 'PE': 'anotacao', 'MX': 'anotacao', 'SI': 'celular', 'PK': 'celular'}
# eleição com cédula ainda não definida ou não confirmada
FORA = {'MX': {'judicial'}, 'PH': {'barmm'}, 'DO': {'municipal'}, 'MA': {'territoriales'}, 'NP': {'sthaniya'}}
# lei em vigor não lida e reforma em andamento: melhor a pessoa montar do que o app errar
SEM_PAIS = {'PA', 'NI', 'ST'}
# nomes traduzidos por nós, sem conferência
SEM_IDIOMA = {'GB': ['cy'], 'IE': ['ga'], 'NZ': ['mi'], 'ZA': ['af', 'zu'], 'TL': ['tet']}
for p in sorted(D.glob('??.json')):
    f = json.loads(p.read_text()); c = f['c']
    if sys.argv[1:] and c not in sys.argv[1:] or c in SEM_PAIS: continue
    if c in SEM_REFERENDO: f['tipos'] = [x for x in f['tipos'] if x['cargos'][0]['voto'] != 'sim']
    f['tipos'] = [x for x in f['tipos'] if x['id'] not in FORA.get(c, ())]
    if c in SO_DEDUCAO: f[SO_DEDUCAO[c]] = 'nao_definido'
    if c in SEM_IDIOMA:
        for i in SEM_IDIOMA[c]:
            f['idiomas'] = [x for x in f['idiomas'] if x != i]
            for x in f['tipos']: x['nome'].pop(i, None); [y['nome'].pop(i, None) for y in x['cargos']]
    if c in AUTORIDADE: f['fontes'] = [{'o': 'autoridade eleitoral', 'url': AUTORIDADE[c]}] + [u for u in f['fontes'] if u['url'] != AUTORIDADE[c]]
    for x in f['tipos']: # o app anota até 25 nomes por voto
        for y in x['cargos']:
            if y.get('max', 0) > 25: y['max'] = 25
    for x in f['tipos']: x['id'] = x['id'].replace('-', '_').lower()
    (R/'paises'/p.name).write_text(json.dumps(f, ensure_ascii=False, indent=1) + '\n')
