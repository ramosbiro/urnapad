#!/usr/bin/env python3
"""Gera dados.js (textos, países e novidades) a partir de ferramentas/idiomas/*.tsv, ferramentas/paises/*.json e novidades.json.
Para incluir um idioma ou país, basta o arquivo. Para com erro se faltar ou sobrar texto, se {0} não bater ou se a ficha estiver fora do formato."""
import json, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent; erros = []; T = {}
for p in sorted((R/'idiomas').glob('*.tsv')):
    d = {}
    for n, l in enumerate(p.read_text().rstrip('\n').split('\n'), 1):
        c = l.split('\t')
        if len(c) != 2 or not c[1].strip(): erros.append(f'{p.name}:{n}: linha inválida')
        elif c[0] in d: erros.append(f'{p.name}: repetida {c[0]}')
        else: d[c[0]] = c[1].strip()
    T[p.stem] = d
for i, d in T.items():
    if set(d) != set(T['pt']): erros.append(f'{i}: faltam {sorted(set(T["pt"])-set(d))} sobram {sorted(set(d)-set(T["pt"]))}')
    for k in d:
        if k in T['pt'] and sorted(re.findall(r'\{\d\}', d[k])) != sorted(re.findall(r'\{\d\}', T['pt'][k])): erros.append(f'{i}: {k}: marcador diferente')
VOTOS = {'num', 'nome', 'varios', 'ordem', 'lista', 'sim'}; P = {}
for p in sorted((R/'paises').glob('??.json')):
    f = json.loads(p.read_text()); c = p.stem; e = lambda m: erros.append(f'{c}: {m}')
    if f['c'] != c: e('código diferente do arquivo')
    if f.get('celular') not in ('proibido', 'permitido', 'nao_definido') or f.get('anotacao') not in ('proibida', 'permitida', 'nao_definido'): e('celular/anotacao')
    fonte = next((x['url'] for x in f.get('fontes', []) if x.get('url', '').startswith('https://')), '')
    if not fonte: e('sem fonte oficial https')
    if not f['tipos'] or len({x['id'] for x in f['tipos']}) != len(f['tipos']): e('tipos vazios ou repetidos')
    tipos = []
    for x in f['tipos']:
        if x['id'] == 'outra' or not re.fullmatch(r'[a-z0-9_]{2,30}', x['id']): e('id de tipo ' + x['id'])
        if x.get('turnos', 1) not in (1, 2): e('turnos')
        if x.get('turnos') == 2 and not any(y.get('segundo') for y in x['cargos']): e(x['id'] + ': 2 turnos sem cargo no segundo')
        if len({y['id'] for y in x['cargos']}) != len(x['cargos']) or not 0 < len(x['cargos']) <= 20: e(x['id'] + ': votos vazios, repetidos ou demais')
        cs = []
        for y in x['cargos']:
            if y['voto'] not in VOTOS or 'en' not in y['nome'] or any(len(n) > 60 for n in y['nome'].values()): e(f"{x['id']}/{y['id']}: voto ou nome")
            if y['voto'] == 'num' and not 1 <= y.get('digitos', 0) <= 8: e(f"{x['id']}/{y['id']}: dígitos")
            if y['voto'] in ('varios', 'ordem', 'lista') and not 1 <= y.get('max', 0) <= 25: e(f"{x['id']}/{y['id']}: max")
            cs.append({k: y[k] for k in ('id', 'nome', 'voto', 'digitos', 'max', 'segundo') if k in y and not (k == 'max' and y['voto'] in ('num', 'nome', 'sim')) and not (k == 'digitos' and y['voto'] != 'num')})
        tipos.append(dict(id=x['id'], nome=x['nome'], turnos=x.get('turnos', 1), cargos=cs))
    P[c] = dict(idiomas=f['idiomas'], tipos=tipos, varia=bool(f.get('varia')), celular=f['celular'], anotacao=f['anotacao'], fonte=fonte)
if erros: sys.exit('\n'.join(erros))
js = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
(R.parent/'dados.js').write_text('// Gerado por ferramentas/gerar.py. Não editar à mão.\nconst TEXTOS = ' + js(T) + ';\nconst PAISES = ' + js(P) + ';\nconst NOVIDADES = ' + js(json.loads((R/'novidades.json').read_text())) + ';\n')
# o site mostra as mesmas fichas do app
(R.parent/'docs/paises.js').write_text('// Gerado por ferramentas/gerar.py. Não editar à mão.\nconst PAISES = ' + js(P) + ';\nconst FORMAS = ' + js({i: {k: T[i][k] for k in T[i] if k[:2] in ('f_', 'q_', 'r_')} for i in ('pt', 'en')}) + ';\nconst IDIOMAS = ' + js(sorted(T)) + ';\n')
print(len(T), 'idiomas,', len(T['pt']), 'textos,', len(P), 'países:', ' '.join(P))
