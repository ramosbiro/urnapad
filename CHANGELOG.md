# Histórico de mudanças

Formato inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/). Fase atual: **Beta**.

## [3.1] — 2026-12-16 (build 14)
- **79 países prontos** (eram 33), com Américas, Europa, África, Ásia e quase todos os países de língua portuguesa. Cada um com o link da autoridade eleitoral; o que não foi confirmado em fonte oficial ficou de fora.
- **73 idiomas** (eram 52).
- A regra da cabine não pede mais para conferir a anotação onde ela já foi confirmada.

## [3.0] — 2026-12-16 (build 13)
- **Para o mundo inteiro:** o app sugere o país pela rede do celular, pelo chip ou pela região do aparelho, sem usar a localização, e já traz as votações de lá. Dá para trocar. São 33 países prontos; nos demais, a pessoa cria os votos.
- **Seis formas de votar:** número, um nome, vários nomes, ordem de preferência, partido com preferências, sim ou não.
- **52 idiomas:** o app segue o idioma do aparelho e pode ser trocado no menu, inclusive os que se escrevem da direita para a esquerda.
- Cada país mostra a regra sobre celular e anotação na cabine, com o link da fonte oficial.
- PDF em qualquer alfabeto. As listas das versões anteriores continuam iguais.

## [2.1] — 2026-12-16 (build 12)
- **Atualização automática** na versão baixada do site: o app confere o `versao.json` deste repositório, baixa o APK, confere o SHA-256 e instala quando a pessoa sai do app. Dá para desligar em Sobre. Na versão da Google Play, quem atualiza é a loja.
- **Tela Sobre** refeita, no padrão dos outros aplicativos.

## [2.0] — 2026-12-16 (build 11)
- **Novo nome: Urnapad** (antes, Colinha Eleitoral), com ícone e cores próprios. O pacote passou a ser `br.com.ramos.urnapad`.
- **Tipo de votação**: geral, municipal ou personalizada. Na personalizada, a pessoa cria os cargos e escolhe de 1 a 8 dígitos para cada um; a geral e a municipal também podem ser ajustadas.
- Número com espaço vazio no meio não se junta mais (1_34 era salvo como 134).
- Cada número é guardado na hora em que é digitado, mesmo que o celular feche o app em seguida. Limpar a lista agora pede confirmação.
- Aviso de que o celular não pode entrar na cabine de votação.
- PDF e impressão em mais de uma página quando há muitos cargos.

## [1.9] — 2026-10-05 (build 10)
- Textos de privacidade revisados; tela "Sobre" informa o backup automático do Android.
- Materiais de publicação na Google Play (política, textos, ícone, gráfico, capturas) e site do projeto.

## [1.8] — 2026-10-05 (build 9)
- Tela **Sobre o app**: versão, build, fase, canal, pacote, data da build, aparelho, novidades e aviso legal.
- **Atualização interna por APK** (somente distribuição direta): escolher o APK, validar pacote/versão e abrir o instalador.
- Builds por canal: `sideload` (APK) e `play` (AAB, sem permissão de instalar pacotes).

## [1.7] — 2026-10-05 (build 8)
- Compartilhar em **PDF** (A4), gerado no próprio app, além do texto; escolha de formato.

## [1.6] — 2026-10-05 (build 7)
- Compartilhar pelo menu nativo do Android (qualquer aplicativo) com texto formatado.

## [1.5] — 2026-10-05 (build 6)
- Nova folha de impressão A4, individual e em lote; impressão abre em A4 com margens de ~10 mm.

## [1.4] — 2026-10-05 (build 5)
- Impressão pelo gerenciador de impressão do Android (plugin nativo `PrintManager`).
- Correção da impressão em lote.

## [1.3] — 2026-10-05 (build 4)
- Campos de dígitos selecionáveis e editáveis; digitar substitui o número e avança.
- Botão ✕ para limpar cada cargo.

## [1.2] — 2026-10-04 (build 3)
- Recuperação automática das colinhas a partir da cópia no IndexedDB.

## [1.1] — 2026-10-04 (build 2)
- Dados por cargo com identificador estável (migração automática das colinhas antigas).
- Títulos escapados (proteção contra HTML), importação validada (mesclar ou substituir), zoom liberado.
- Cargo renomeado para "Deputado Estadual"; dígitos centralizados.
- Novo `appId` `br.com.ramos.colinha` e assinatura de release própria.

## [1.0] — 2026-10-04 (build 1)
- Primeira versão: colinhas por turno, backup em JSON, tema claro/escuro.
