#!/usr/bin/env bash
# Publica a versão que está no build.gradle: compila, confere, cria a release e, por ÚLTIMO, o versao.json,
# que é o aviso que os aparelhos consultam para se atualizar. Assim ele nunca aponta para um APK que não existe.
set -euo pipefail
cd "$(dirname "$0")"; REPO=ramosbiro/urnapad; APP="$HOME/urnapad-app"
V=$(grep -oP 'versionName "\K[^"]+' "$APP/android/app/build.gradle"); COD=$(grep -oP 'versionCode \K\d+' "$APP/android/app/build.gradle")
python3 -c "import json,sys; sys.exit(json.load(open('ferramentas/novidades.json'))[0]['v']!='$V')" || { echo "falta a $V no topo de ferramentas/novidades.json"; exit 1; }
grep -q "^## \[$V\]" CHANGELOG.md || { echo "falta a $V no CHANGELOG.md"; exit 1; }
gh release view "v$V" -R $REPO >/dev/null 2>&1 && { echo "v$V já foi publicada"; exit 1; }
./build.sh >/dev/null; A="$HOME/projects/Urnapad-$V.apk"; B=$(ls -d ~/android-sdk/build-tools/* | tail -1)
"$B/aapt" dump badging "$A" | grep -q "versionCode='$COD' versionName='$V'" || { echo "APK de outra versão"; exit 1; }
"$B/apksigner" verify --print-certs "$A" | grep -q 2507f8037de51b7b070e74bea8f64e2c4ea861c0125dffffb86858a437564536 || { echo "assinatura diferente"; exit 1; }
SHA=$(sha256sum "$A" | cut -d' ' -f1)
for R in "$APP" .; do git -C "$R" add -A; git -C "$R" diff --cached --quiet || git -C "$R" commit -qm "Urnapad $V"; git -C "$R" push -q origin main; done
{ awk -v v="[$V]" '/^## /{p=($2==v)} p && /^- /' CHANGELOG.md; printf '\n**Como instalar:** baixe o `Urnapad-%s.apk`, abra e permita a instalação. Quem já usa a 2.1 ou mais nova recebe sozinho.\n\nAplicativo independente, sem vínculo com autoridades eleitorais, governos, partidos ou candidatos.\n\nSHA-256 `%s`\n' "$V" "$SHA"; } > /tmp/urnapad-notas.md
gh release create "v$V" "$A" -R $REPO --target main -t "Urnapad $V" -F /tmp/urnapad-notas.md
python3 - "$V" "$COD" "$(date +%d/%m/%Y)" "$SHA" "$(stat -c %s "$A")" > versao.json <<'P'
import json,sys; v,c,d,s,t=sys.argv[1:]
print(json.dumps(dict(nome='Urnapad',versao=v,codigo=int(c),data=d,apk=f'https://github.com/ramosbiro/urnapad/releases/download/v{v}/Urnapad-{v}.apk',sha256=s,tamanho=int(t)),indent=2,ensure_ascii=False))
P
git add versao.json; git commit -qm "versao.json: $V"; git push -q origin main; echo "publicada: $V"
