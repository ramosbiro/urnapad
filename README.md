<div align="center">

<img src="docs/assets/og-image.jpg" width="100%" alt="Urnapad" />

### [⬇️ Baixar para Android](https://github.com/ramosbiro/urnapad/releases/latest) · [🌐 Site](https://ramosbiro.github.io/urnapad/)

</div>

**Urnapad** é um app Android **independente** para anotar em casa as suas escolhas, na ordem da votação, e levar no papel. Ele se ajusta ao **país** em que você vota e ao seu **idioma**, funciona sem internet e não coleta dados.

> O app **não** é oficial, não tem vínculo com autoridades eleitorais, governos, partidos ou candidatos, e não simula a urna nem registra voto. Cada país mostra a regra sobre celular e anotação, com o link da fonte oficial.

## O que ele faz
- **País detectado no aparelho** (dá para trocar), com as votações de lá já montadas. País ainda sem ficha? Você cria os votos
- **Seis formas de votar:** número, um nome, vários nomes, ordem de preferência, partido com preferências, sim ou não
- **Votação personalizada:** cargos e formas de votar do seu jeito
- Várias listas, 1º e 2º turno, ordem própria e seleção em lote
- Compartilha em texto ou PDF pelo menu do Android
- Imprime em A4, uma lista por folha ou várias
- Backup em arquivo, com opção de juntar ou substituir
- Tema claro e escuro
- **Atualiza sozinho:** confere, baixa e instala a versão nova quando você sai do app

## Instalar
Baixe o APK da [última versão](https://github.com/ramosbiro/urnapad/releases/latest), abra e permita a instalação. Android 7.0 ou mais novo. Versão beta.

## Privacidade
O que você anota não é coletado nem enviado: as listas ficam no aparelho. A única consulta à internet é aqui ao GitHub, para saber se há versão nova. [Política completa](https://ramosbiro.github.io/urnapad/privacidade.html).

## Código
`index.html` (telas), `app.js` (motor, sem dependências) e `dados.js`, gerado por `ferramentas/gerar.py` a partir de `ferramentas/idiomas/*.tsv` e `ferramentas/paises/*.json`. Para incluir um idioma ou um país, basta o arquivo. O projeto Android fica em [urnapad-android](https://github.com/ramosbiro/urnapad-android).

As traduções ainda não foram revisadas por falantes nativos: correções são bem-vindas.

**Encontrou erro na votação do seu país?** [Conte aqui](https://github.com/ramosbiro/urnapad/issues/new), com o link da fonte oficial.

`./publicar.sh` testa, compila e publica; `versao.json` é o que os aparelhos consultam. `./build.sh` gera o APK e `./build.sh play` gera o AAB da loja (Node 20+, JDK 21, Android SDK e chave própria).

---
Feito por [Leandro Ramos](https://github.com/ramosbiro)
