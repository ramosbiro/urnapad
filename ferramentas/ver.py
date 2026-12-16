#!/usr/bin/env python3
"""Mostra fichas de país numa forma curta, para revisão: ver.py FI SE ... (lê notas/paises; sem argumento, ferramentas/paises)."""
import json, pathlib, sys
R = pathlib.Path(__file__).resolve().parent; D = R.parent/'notas/paises' if sys.argv[1:] else R/'paises'
for c in sys.argv[1:] or sorted(p.stem for p in D.glob('*.json')):
    f = json.loads((D/f'{c}.json').read_text()); print(f"\n{c} {f['idiomas']} varia={f.get('varia')} celular={f['celular']} anotação={f['anotacao']}\n  regra: {f.get('regra','')}")
    for x in f['tipos']:
        print(f"  [{x['id']}] {' / '.join(x['nome'].values())}  turnos={x.get('turnos',1)}")
        for y in x['cargos']: print(f"     {y['voto']}{y.get('digitos','') or y.get('max','')}{' 2ºT' if y.get('segundo') else ''}  {' / '.join(y['nome'].values())}")
    for u in f['fontes']: print('   ', u['url'][:150])
    print('  dúvidas:', f.get('duvidas', '')[:700])
