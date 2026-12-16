<div align="center">

<img src="docs/assets/og-image.jpg" width="100%" alt="Urnapad: seus números na ordem da urna" />

### [⬇️ Baixar para Android](https://github.com/ramosbiro/urnapad/releases/latest) · [🌐 Site](https://ramosbiro.github.io/urnapad/)

</div>

**Urnapad** é um app Android **independente** para anotar os números antes de votar, na ordem da urna. É a sua cola eleitoral organizada: funciona sem internet, não coleta dados e sai impressa em A4.

> O app **não** é oficial, não tem vínculo com a Justiça Eleitoral, o TSE, partidos ou candidatos, e não simula a urna nem registra voto. O celular não pode entrar na cabine: leve a lista impressa ou no papel.

## O que ele faz
- **Tipo de votação:** geral, municipal ou personalizada, com os cargos e a quantidade de dígitos que você quiser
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
`index.html` é o app inteiro (HTML, CSS e JavaScript, sem dependências). O projeto Android que o empacota fica em [urnapad-android](https://github.com/ramosbiro/urnapad-android). `docs/` é o site e `loja/` guarda os textos e as imagens da Google Play. As mudanças estão no [CHANGELOG](CHANGELOG.md).

`./publicar.sh` testa, compila e publica; `versao.json` é o que os aparelhos consultam. `./build.sh` gera o APK e `./build.sh play` gera o AAB da loja (Node 20+, JDK 21, Android SDK e chave própria).

---
Feito por [Leandro Ramos](https://github.com/ramosbiro)
